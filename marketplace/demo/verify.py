"""Check that the browser port in demo/engine.js still agrees with the Python engine.

A second implementation of the same logic is a liability unless something keeps the two
honest. This runs the same queries and wizard profiles through both and diffs the
results; any divergence in parsed filters, result ordering, relaxation choices or match
scores fails the run.

    python -m marketplace.demo.verify
"""

from __future__ import annotations

import json
import subprocess
import sys
from pathlib import Path

from marketplace import catalog, lifestyle, search
from marketplace.demo import build

HERE = Path(__file__).parent

QUERIES = [
    "",
    "bmw karavan do 15000 eur dizel automatik od 2015 blizu zagreba",
    "obiteljski suv 7 sjedala 4x4 vucna kuka",
    "jeftin gradski auto malo km do 8000 eur",
    "elektricni auto s panorama krovom preko 200 ks",
    "skoda octavia combi 2019 do 150000 km",
    "porsche kombi elektricni do 5000 eur",
    "vw golf do 150 tis km",
    "mercedes limuzina od 2020 preko 250 ks",
    "kabriolet benzin rucni",
    "pouzdan obiteljski karavan od 5000 do 20000 eur",
    "tesla",
    "auto do 2018",
    "hibrid automatik novije 50 km od splita",
]

SORTS = ["relevance", "price_asc", "year_desc", "power_desc"]

PROFILES = [
    dict(household="small_family", primary_use="commute", annual_km="25_40k",
         parking="driveway", cargo=["stroller", "dog"], terrain="snow", towing="light",
         budget=25000, priorities=["running_costs", "reliability", "safety"], driving_style="calm"),
    dict(household="solo", primary_use="city", annual_km="under_8k",
         parking="garage_charger", cargo=["none"], terrain="urban", towing="no",
         budget=20000, priorities=["eco", "tech"], driving_style="normal"),
    dict(household="couple", primary_use="work", annual_km="15_25k",
         parking="driveway", cargo=["tools"], terrain="gravel", towing="heavy",
         budget=40000, priorities=["space", "reliability"], driving_style="normal"),
    dict(household="crew", primary_use="highway", annual_km="over_40k",
         parking="public", cargo=["luggage"], terrain="urban", towing="no",
         budget=60000, priorities=["comfort", "performance"], driving_style="dynamic"),
    dict(household="large_family", primary_use="mixed", annual_km="8_15k",
         parking="tight_street", cargo=["stroller"], terrain="hills", towing="no",
         budget=15000, priorities=["running_costs"], driving_style="calm"),
]


def python_results(listings):
    out = {"search": {}, "recommend": {}, "parse": {}}

    for query in QUERIES:
        out["parse"][query] = search.parse_query(query).to_dict()

    for query in QUERIES:
        for sort in SORTS:
            result = search.search(listings, query, None, sort, 12, 0)
            out["search"][f"{sort}::{query}"] = {
                "total": result["total"],
                "ids": [l["id"] for l in result["results"]],
                "chips": [c["label"] for c in result["understood"]["chips"]],
                "soft": result["understood"]["soft"],
                "keywords": result["understood"]["keywords"],
                "relaxations": [[r["label"], r["total"]] for r in result["relaxations"]],
                "fallback": ([result["fallback"]["label"], result["fallback"]["total"]]
                             if result["fallback"] else None),
                "facets": result["facets"],
            }

    for index, profile in enumerate(PROFILES):
        result = lifestyle.recommend(listings, profile, 8)
        out["recommend"][str(index)] = {
            "summary": result["summary"],
            "considered": result["considered"],
            "matches": [
                {
                    "id": m["listing_id"], "score": m["score"],
                    "reasons": [r["text"] for r in m["reasons"]],
                    "tco": m["tco"]["running_year"], "total_3y": m["tco"]["total_3y"],
                }
                for m in result["matches"]
            ],
        }
    return out


NODE_RUNNER = """
const Engine = require(process.argv[2]);
const payload = JSON.parse(require('fs').readFileSync(process.argv[3], 'utf8'));
Engine.init(payload.data);
const listings = payload.data.listings;
const out = { search: {}, recommend: {}, parse: {} };

for (const query of payload.queries) {
  const p = Engine.parseQuery(query);
  out.parse[query] = { filters: p.filters, chips: p.chips, soft: p.soft, keywords: p.keywords };
}

for (const query of payload.queries) {
  for (const sort of payload.sorts) {
    const r = Engine.search(listings, query, null, sort, 12, 0);
    out.search[`${sort}::${query}`] = {
      total: r.total,
      ids: r.results.map((l) => l.id),
      chips: r.understood.chips.map((c) => c.label),
      soft: r.understood.soft,
      keywords: r.understood.keywords,
      relaxations: r.relaxations.map((x) => [x.label, x.total]),
      fallback: r.fallback ? [r.fallback.label, r.fallback.total] : null,
      facets: r.facets,
    };
  }
}

payload.profiles.forEach((profile, index) => {
  const r = Engine.recommend(listings, profile, 8);
  out.recommend[String(index)] = {
    summary: r.summary,
    considered: r.considered,
    matches: r.matches.map((m) => ({
      id: m.listing_id, score: m.score,
      reasons: m.reasons.map((x) => x.text),
      tco: m.tco.running_year, total_3y: m.tco.total_3y,
    })),
  };
});

process.stdout.write(JSON.stringify(out));
"""


def node_results(data):
    payload_file = HERE / ".verify-input.json"
    runner_file = HERE / ".verify-runner.js"
    payload_file.write_text(json.dumps({
        "data": data, "queries": QUERIES, "sorts": SORTS, "profiles": PROFILES,
    }, ensure_ascii=False), encoding="utf-8")
    runner_file.write_text(NODE_RUNNER, encoding="utf-8")
    try:
        proc = subprocess.run(
            ["node", str(runner_file), str(HERE / "engine.js"), str(payload_file)],
            capture_output=True, text=True, timeout=300,
        )
        if proc.returncode != 0:
            print(proc.stderr, file=sys.stderr)
            raise SystemExit("node runner failed")
        return json.loads(proc.stdout)
    finally:
        payload_file.unlink(missing_ok=True)
        runner_file.unlink(missing_ok=True)


def diff(path, a, b, problems):
    if isinstance(a, dict) and isinstance(b, dict):
        for key in sorted(set(a) | set(b)):
            if key not in a:
                problems.append(f"{path}.{key}: missing in python")
            elif key not in b:
                problems.append(f"{path}.{key}: missing in js")
            else:
                diff(f"{path}.{key}", a[key], b[key], problems)
    elif isinstance(a, list) and isinstance(b, list):
        if len(a) != len(b):
            problems.append(f"{path}: length {len(a)} (py) vs {len(b)} (js)")
        for i, (x, y) in enumerate(zip(a, b)):
            diff(f"{path}[{i}]", x, y, problems)
    elif isinstance(a, float) or isinstance(b, float):
        if abs(float(a) - float(b)) > 0.01:
            problems.append(f"{path}: {a} (py) vs {b} (js)")
    elif a != b:
        problems.append(f"{path}: {a!r} (py) vs {b!r} (js)")


def main() -> int:
    data = build.build_data()
    listings = data["listings"]
    print(f"Comparing {len(listings)} listings across {len(QUERIES)} queries "
          f"x {len(SORTS)} sorts and {len(PROFILES)} wizard profiles ...")

    expected = python_results(listings)
    actual = node_results(data)

    problems: list[str] = []
    diff("", expected, actual, problems)

    if problems:
        print(f"\n{len(problems)} divergence(s):\n")
        for line in problems[:40]:
            print("  " + line)
        if len(problems) > 40:
            print(f"  ... and {len(problems) - 40} more")
        return 1

    checks = len(expected["search"]) + len(expected["recommend"]) + len(expected["parse"])
    print(f"OK — Python and JS agree on all {checks} cases.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
