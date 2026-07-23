#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
immowelt_scraper.py
===================

Scraper za pojedinačni oglas s Immowelt / ImmoScout-tipa portala koji
blokiraju "obične" HTTP klijente (requests, curl) putem detekcije botova
na razini CDN-a (Cloudflare / bot-management).

Zašto Playwright a ne requests
--------------------------------
Immowelt ne vraća sadržaj na jednostavan GET zahtjev bez pravog preglednika:
- provjerava JS izazove (bot challenge),
- traži realan TLS/HTTP otisak preglednika,
- renderira dio sadržaja tek nakon izvršavanja JavaScripta.

Zato koristimo pravi Chromium (Playwright) s realnim "otiskom":
- njemačka lokalizacija (de-DE), vremenska zona Europe/Berlin,
- realan User-Agent i Accept-Language zaglavlja,
- uklanjanje `navigator.webdriver` i sličnih automation-tragova,
- čekanje da se mreža smiri prije čitanja DOM-a,
- automatsko prihvaćanje cookie/consent bannera.

Podatke izvlačimo iz STRUKTURIRANIH izvora kad god je moguće
(JSON-LD i ugrađeni `__NEXT_DATA__`/state JSON), a tek onda iz DOM selektora.
To je otpornije na kozmetičke promjene stranice.

Etika / odgovorno korištenje
----------------------------
Ova skripta dohvaća JEDAN javno vidljiv oglas za osobnu upotrebu, uz pauze
i bez opterećivanja servera. Poštuj Uvjete korištenja portala i ne koristi je
za masovno prikupljanje. `--delay` i jedan zahtjev po pokretanju su namjerni.

Upotreba
--------
    pip install playwright
    playwright install chromium        # na tvom računalu (ne u ograničenom okruženju)

    python3 immowelt_scraper.py "https://www.immowelt.de/expose/<id>"
    python3 immowelt_scraper.py "<url>" --output oglas.json --screenshot oglas.png
    python3 immowelt_scraper.py "<url>" --headful          # vidljiv preglednik (debug)

Napomena o okruženju
--------------------
Ako pokrećeš u okruženju čiji mrežni proxy ne dopušta izlaz na immowelt.de,
dohvat neće uspjeti bez obzira na kvalitetu skripte — pokreni je na računalu
s normalnim pristupom internetu.
"""

from __future__ import annotations

import argparse
import glob
import json
import os
import re
import sys
import time
from typing import Any, Dict, List, Optional

try:
    from playwright.sync_api import (
        TimeoutError as PWTimeout,
        sync_playwright,
    )
except ImportError:  # pragma: no cover
    sys.stderr.write(
        "Playwright nije instaliran. Pokreni:\n"
        "    pip install playwright && playwright install chromium\n"
    )
    sys.exit(2)


# Realan, aktualan desktop Chrome UA (uskladi Chrome verziju s onom koju
# stvarno koristiš ako želiš maksimalnu vjerodostojnost otiska).
DEFAULT_UA = (
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
    "(KHTML, like Gecko) Chrome/126.0.6478.127 Safari/537.36"
)

# Init-skripta koja skriva najočitije automation-tragove PRIJE nego stranica
# učita svoj bot-detection kod. Ne čini preglednik "nevidljivim", ali uklanja
# trivijalne signale (navigator.webdriver, prazan plugins, chrome objekt...).
STEALTH_JS = r"""
Object.defineProperty(navigator, 'webdriver', {get: () => undefined});
Object.defineProperty(navigator, 'languages', {get: () => ['de-DE', 'de', 'en-US', 'en']});
Object.defineProperty(navigator, 'plugins', {get: () => [1, 2, 3, 4, 5]});
window.chrome = window.chrome || { runtime: {} };
const originalQuery = window.navigator.permissions && window.navigator.permissions.query;
if (originalQuery) {
  window.navigator.permissions.query = (parameters) =>
    parameters.name === 'notifications'
      ? Promise.resolve({ state: Notification.permission })
      : originalQuery(parameters);
}
"""

# Tekstovi gumba za prihvaćanje kolačića (Immowelt/Usercentrics CMP je
# najčešće njemački; dodajemo i engleske varijante za svaki slučaj).
CONSENT_TEXTS = [
    "Alle akzeptieren",
    "Alle akzeptieren & schließen",
    "Akzeptieren",
    "Zustimmen",
    "Einverstanden",
    "Accept all",
    "Accept All",
    "Accept",
    "I agree",
]


def find_chromium_executable() -> Optional[str]:
    """Pronađi upotrebljiv Chromium.

    Redoslijed:
      1) IMMOWELT_CHROME env var (izričita putanja),
      2) predinstalirani Chromium u ograničenim okruženjima
         (/opt/pw-browsers/chromium-*/chrome-linux/chrome),
      3) None -> Playwright koristi svoj paketirani preglednik
         (nakon `playwright install`).
    """
    env = os.environ.get("IMMOWELT_CHROME")
    if env and os.path.exists(env):
        return env

    for pattern in (
        "/opt/pw-browsers/chromium-*/chrome-linux/chrome",
        "/opt/pw-browsers/chromium-*/chrome-linux/headless_shell",
    ):
        matches = sorted(glob.glob(pattern))
        if matches:
            return matches[-1]

    return None


def try_dismiss_consent(page) -> bool:
    """Pokušaj zatvoriti cookie/consent banner.

    CMP zna biti u iframeu (Usercentrics), pa gledamo i glavni frame i
    sve podframeove. Vraća True ako je nešto kliknuto.
    """
    frames = [page.main_frame] + list(page.frames)
    seen = set()
    for frame in frames:
        if id(frame) in seen:
            continue
        seen.add(id(frame))
        for label in CONSENT_TEXTS:
            try:
                btn = frame.get_by_role("button", name=re.compile(re.escape(label), re.I))
                if btn.count() > 0:
                    btn.first.click(timeout=2500)
                    page.wait_for_timeout(600)
                    return True
            except Exception:
                # get_by_role nije uvijek dostupan na svakom frameu / labelu
                try:
                    loc = frame.locator(f"button:has-text('{label}')")
                    if loc.count() > 0:
                        loc.first.click(timeout=2500)
                        page.wait_for_timeout(600)
                        return True
                except Exception:
                    continue
    return False


def extract_json_ld(page) -> List[dict]:
    """Pokupi sve JSON-LD blokove (schema.org). Immowelt oglasi obično
    sadrže tip 'Residence'/'Product'/'Offer' s cijenom i adresom."""
    out: List[dict] = []
    try:
        raw_blocks = page.eval_on_selector_all(
            'script[type="application/ld+json"]',
            "els => els.map(e => e.textContent)",
        )
    except Exception:
        return out
    for raw in raw_blocks or []:
        if not raw:
            continue
        try:
            data = json.loads(raw)
        except Exception:
            continue
        if isinstance(data, list):
            out.extend(x for x in data if isinstance(x, dict))
        elif isinstance(data, dict):
            # @graph obrazac
            if isinstance(data.get("@graph"), list):
                out.extend(x for x in data["@graph"] if isinstance(x, dict))
            else:
                out.append(data)
    return out


def extract_next_data(page) -> Optional[dict]:
    """Immowelt (Next.js) često ugradi cijeli state u <script id="__NEXT_DATA__">.
    To je najbogatiji izvor podataka ako postoji."""
    try:
        raw = page.eval_on_selector(
            'script#__NEXT_DATA__', "e => e.textContent"
        )
    except Exception:
        raw = None
    if not raw:
        return None
    try:
        return json.loads(raw)
    except Exception:
        return None


def _first_text(page, selectors: List[str]) -> Optional[str]:
    for sel in selectors:
        try:
            loc = page.locator(sel)
            if loc.count() > 0:
                txt = (loc.first.inner_text(timeout=1500) or "").strip()
                if txt:
                    return re.sub(r"\s+", " ", txt)
        except Exception:
            continue
    return None


def extract_dom_fallback(page) -> Dict[str, Any]:
    """Rezervni izvlačitelj iz DOM-a kad strukturirani podaci nedostaju.
    Selektori se s vremenom mijenjaju — zato je ovo zadnja linija obrane,
    a ne primarni izvor."""
    data: Dict[str, Any] = {}
    data["title"] = _first_text(page, [
        "h1",
        '[data-testid="aviv.CDP.Title"]',
        '[class*="title" i] h1',
    ])
    data["price"] = _first_text(page, [
        '[data-testid*="price" i]',
        '[class*="price" i]',
        'div:has-text("Kaufpreis")',
        'div:has-text("Kaltmiete")',
    ])
    data["address"] = _first_text(page, [
        '[data-testid*="location" i]',
        '[class*="location" i]',
        '[class*="address" i]',
    ])
    data["description"] = _first_text(page, [
        '[data-testid*="description" i]',
        '[class*="description" i]',
        'section:has-text("Objektbeschreibung")',
    ])
    # Ključne činjenice (m², sobe) — pokupimo sve "hard fact" natpise.
    facts: List[str] = []
    for sel in ['[class*="hardfact" i]', '[data-testid*="fact" i]', 'dl', 'ul[class*="fact" i]']:
        try:
            loc = page.locator(sel)
            n = min(loc.count(), 20)
            for i in range(n):
                t = (loc.nth(i).inner_text(timeout=1000) or "").strip()
                if t:
                    facts.append(re.sub(r"\s+", " ", t))
        except Exception:
            continue
    if facts:
        data["facts_raw"] = facts
    return {k: v for k, v in data.items() if v}


def summarize_json_ld(blocks: List[dict]) -> Dict[str, Any]:
    """Izvuci najkorisnija polja iz JSON-LD blokova u ravnu strukturu."""
    summary: Dict[str, Any] = {}
    for b in blocks:
        t = b.get("@type")
        types = t if isinstance(t, list) else [t]
        if "name" in b and "title" not in summary:
            summary["title"] = b["name"]
        if "description" in b and "description" not in summary:
            summary["description"] = b["description"]
        offers = b.get("offers")
        if isinstance(offers, dict):
            price = offers.get("price") or offers.get("lowPrice")
            if price and "price" not in summary:
                summary["price"] = price
                summary["priceCurrency"] = offers.get("priceCurrency")
        addr = b.get("address")
        if isinstance(addr, dict) and "address" not in summary:
            parts = [
                addr.get("streetAddress"),
                addr.get("postalCode"),
                addr.get("addressLocality"),
                addr.get("addressRegion"),
                addr.get("addressCountry"),
            ]
            summary["address"] = ", ".join(p for p in parts if p)
        for key in ("floorSize", "numberOfRooms"):
            if key in b and key not in summary:
                val = b[key]
                if isinstance(val, dict):
                    val = val.get("value") or val.get("name") or val
                summary[key] = val
        if types and "schema_types" not in summary:
            summary["schema_types"] = [x for x in types if x]
    return summary


def scrape(
    url: str,
    *,
    headful: bool = False,
    timeout_ms: int = 45000,
    delay_s: float = 2.0,
    screenshot: Optional[str] = None,
    save_html: Optional[str] = None,
) -> Dict[str, Any]:
    chrome = find_chromium_executable()

    with sync_playwright() as p:
        launch_kwargs: Dict[str, Any] = {
            "headless": not headful,
            "args": [
                "--no-sandbox",
                "--disable-blink-features=AutomationControlled",
                "--disable-dev-shm-usage",
            ],
        }
        if chrome:
            launch_kwargs["executable_path"] = chrome

        browser = p.chromium.launch(**launch_kwargs)
        context = browser.new_context(
            locale="de-DE",
            timezone_id="Europe/Berlin",
            user_agent=DEFAULT_UA,
            viewport={"width": 1366, "height": 900},
            extra_http_headers={
                "Accept-Language": "de-DE,de;q=0.9,en;q=0.8",
                "Accept": (
                    "text/html,application/xhtml+xml,application/xml;q=0.9,"
                    "image/avif,image/webp,*/*;q=0.8"
                ),
                "Sec-Fetch-Dest": "document",
                "Sec-Fetch-Mode": "navigate",
                "Sec-Fetch-Site": "none",
                "Upgrade-Insecure-Requests": "1",
            },
        )
        context.add_init_script(STEALTH_JS)
        page = context.new_page()

        result: Dict[str, Any] = {"url": url}
        try:
            resp = page.goto(url, wait_until="domcontentloaded", timeout=timeout_ms)
            result["http_status"] = resp.status if resp else None

            # Daj JS izazovu / lijenom sadržaju vremena, pa smiri mrežu.
            try:
                page.wait_for_load_state("networkidle", timeout=timeout_ms)
            except PWTimeout:
                pass

            if try_dismiss_consent(page):
                result["consent_dismissed"] = True
                try:
                    page.wait_for_load_state("networkidle", timeout=15000)
                except PWTimeout:
                    pass

            # Blaga "ljudska" pauza + mali scroll da se okinu lazy-load blokovi.
            page.wait_for_timeout(int(delay_s * 1000))
            try:
                page.mouse.wheel(0, 1800)
                page.wait_for_timeout(800)
            except Exception:
                pass

            result["final_url"] = page.url
            result["page_title"] = page.title()

            json_ld = extract_json_ld(page)
            if json_ld:
                result["json_ld_summary"] = summarize_json_ld(json_ld)
                result["json_ld_raw"] = json_ld

            next_data = extract_next_data(page)
            if next_data:
                # Cijeli __NEXT_DATA__ zna biti golem; spremi ga zasebno u HTML/JSON
                # ako treba. Ovdje zadržavamo samo props radi preglednosti.
                result["next_data_props"] = next_data.get("props")

            dom = extract_dom_fallback(page)
            if dom:
                result["dom_fallback"] = dom

            # Detekcija bot-zida da korisnik zna zašto je prazno.
            body_txt = ""
            try:
                body_txt = (page.inner_text("body", timeout=5000) or "").lower()
            except Exception:
                pass
            if any(s in body_txt for s in (
                "verify you are human", "are you a robot", "captcha",
                "zugriff verweigert", "access denied", "blockiert",
            )):
                result["blocked_warning"] = (
                    "Stranica je vjerojatno prikazala bot/CAPTCHA zid. "
                    "Probaj --headful, sporiji --delay, ili rezidencijalni proxy."
                )

            if screenshot:
                page.screenshot(path=screenshot, full_page=True)
                result["screenshot"] = screenshot

            if save_html:
                with open(save_html, "w", encoding="utf-8") as fh:
                    fh.write(page.content())
                result["saved_html"] = save_html

        finally:
            context.close()
            browser.close()

        return result


def main(argv: Optional[List[str]] = None) -> int:
    parser = argparse.ArgumentParser(
        description="Scrape jednog Immowelt oglasa pravim preglednikom (Playwright)."
    )
    parser.add_argument("url", help="URL oglasa (https://www.immowelt.de/expose/...)")
    parser.add_argument("-o", "--output", help="Spremi rezultat kao JSON u datoteku")
    parser.add_argument("--screenshot", help="Spremi full-page screenshot (PNG)")
    parser.add_argument("--save-html", help="Spremi renderirani HTML u datoteku")
    parser.add_argument("--headful", action="store_true",
                        help="Prikaži preglednik (korisno za debug/CAPTCHA)")
    parser.add_argument("--timeout", type=int, default=45000,
                        help="Timeout u ms (zadano 45000)")
    parser.add_argument("--delay", type=float, default=2.0,
                        help="Pauza u sekundama nakon učitavanja (pristojnost)")
    parser.add_argument("--retries", type=int, default=2,
                        help="Broj ponovnih pokušaja uz eksponencijalni backoff")
    args = parser.parse_args(argv)

    if not re.match(r"^https?://", args.url):
        parser.error("URL mora počinjati s http(s)://")

    last_err: Optional[Exception] = None
    for attempt in range(1, args.retries + 2):
        try:
            data = scrape(
                args.url,
                headful=args.headful,
                timeout_ms=args.timeout,
                delay_s=args.delay,
                screenshot=args.screenshot,
                save_html=args.save_html,
            )
            payload = json.dumps(data, ensure_ascii=False, indent=2)
            if args.output:
                with open(args.output, "w", encoding="utf-8") as fh:
                    fh.write(payload)
                sys.stderr.write(f"Spremljeno u {args.output}\n")
            else:
                print(payload)

            if data.get("blocked_warning"):
                return 3
            return 0
        except Exception as exc:  # noqa: BLE001
            last_err = exc
            if attempt <= args.retries:
                wait = 2 ** attempt
                sys.stderr.write(
                    f"Pokušaj {attempt} nije uspio ({exc}); ponavljam za {wait}s...\n"
                )
                time.sleep(wait)
            else:
                break

    sys.stderr.write(f"Dohvat nije uspio nakon {args.retries + 1} pokušaja: {last_err}\n")
    return 1


if __name__ == "__main__":
    raise SystemExit(main())
