"""Assemble the standalone demo page.

Everything the marketplace does -- parsing, ranking, relaxation, wizard scoring, cost
estimates, images -- is inlined into one HTML file so the demo runs from the filesystem
with no server and no network. The page reuses the real app's stylesheet and app.js
verbatim; only the transport is swapped (see demo/transport.js).

    python -m marketplace.demo.build            # writes marketplace/demo/index.html
    python -m marketplace.demo.build -n 400
"""

from __future__ import annotations

import argparse
import json
from pathlib import Path

from marketplace import catalog

HERE = Path(__file__).parent
STATIC = HERE.parent / "static"
LISTINGS_FILE = HERE.parent / "data" / "listings.json"

# Fields the browser recomputes or never reads -- dropped to keep the page small.
DROP_FIELDS = {"images", "vpic_verified"}

DEFAULT_COUNT = 400


def build_data(count: int = DEFAULT_COUNT) -> dict:
    """The dataset embedded in the page: listings plus the lookups the parser needs."""
    if not LISTINGS_FILE.exists():
        raise SystemExit("Run `python -m marketplace.seed` first.")
    payload = json.loads(LISTINGS_FILE.read_text(encoding="utf-8"))

    listings = [
        {k: v for k, v in listing.items() if k not in DROP_FIELDS}
        for listing in payload["listings"][:count]
    ]
    return {
        "dataset": {
            "generated_for": payload.get("generated_for"),
            "count": len(listings),
            "source": payload.get("source"),
        },
        # The query parser matches models and makes against this.
        "catalog": [{"make": e["make"], "model": e["model"]} for e in catalog.CATALOG],
        "cities": [
            {"name": name, "country": cc, "lat": lat, "lon": lon}
            for name, cc, lat, lon in catalog.CITIES
        ],
        "listings": listings,
    }


def build_html(count: int = DEFAULT_COUNT) -> str:
    data = build_data(count)
    styles = (STATIC / "styles.css").read_text(encoding="utf-8")
    app_js = (STATIC / "app.js").read_text(encoding="utf-8")
    engine_js = (HERE / "engine.js").read_text(encoding="utf-8")
    transport_js = (HERE / "transport.js").read_text(encoding="utf-8")
    body = (HERE / "shell.html").read_text(encoding="utf-8")

    # </script> inside a JSON string would close the tag early.
    data_json = json.dumps(data, ensure_ascii=False, separators=(",", ":")).replace("</", "<\\/")

    return f"""<title>AutoMatch — pametna pretraga automobila</title>
<style>
{styles}
</style>
{body}
<script>window.DEMO_DATA = {data_json};</script>
<script>
{engine_js}
</script>
<script>
{transport_js}
</script>
<script>
{app_js}
</script>
"""


def main() -> int:
    parser = argparse.ArgumentParser(description="Build the standalone demo page.")
    parser.add_argument("-n", "--count", type=int, default=DEFAULT_COUNT)
    parser.add_argument("--out", type=Path, default=HERE / "index.html")
    args = parser.parse_args()

    html = build_html(args.count)
    args.out.write_text(html, encoding="utf-8")
    size_mb = args.out.stat().st_size / 1_048_576
    print(f"Wrote {args.out} ({size_mb:.2f} MB, {args.count} listings)")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
