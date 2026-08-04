"""Deterministic, dependency-free vehicle imagery.

The marketplace needs pictures. Real listing photos live behind CDNs that are not
reachable from every environment (and are not ours to redistribute), so instead of
shipping broken <img> tags we render a side-profile SVG per listing: the silhouette
comes from the body type, the paint from the listing colour, and both are derived
from the listing id so a given car always looks the same.

When `seed.py` runs somewhere with open network access it can swap these for
imagin.studio CDN urls (see IMAGIN_TEMPLATE) -- the frontend does not care which of
the two it gets, it just renders `listing.images[]`.
"""

from __future__ import annotations

import hashlib
from typing import Dict, List, Tuple

# Photoreal renders keyed by make/model, used by seed.py when the network allows it.
# `customer` is imagin.studio's public demo tenant, widely used in open-source samples.
IMAGIN_TEMPLATE = (
    "https://cdn.imagin.studio/getimage?customer=hrjavascript-mastery"
    "&make={make}&modelFamily={model}&zoomType=fullscreen&angle={angle}&paintId={paint}"
)

# --- silhouettes -----------------------------------------------------------------
# Every profile is drawn in a 480x240 viewBox. `body` is the outer shell, `glass` the
# greenhouse, and `wheels` the axle centres. Bodies are drawn on a 202px ground line.

Profile = Dict[str, object]

_PROFILES: Dict[str, Profile] = {
    "sedan": {
        "body": (
            "M28,150 L30,124 Q34,110 52,106 L146,100 Q168,72 200,66 L296,66 "
            "Q334,70 352,102 L438,110 Q456,114 456,132 L456,150 Z"
        ),
        "glass": [
            "M156,100 Q176,78 202,74 L242,74 L242,100 Z",
            "M252,74 L292,74 Q322,78 338,100 L252,100 Z",
        ],
        "wheels": [(120, 150), (368, 150)],
        "radius": 34,
    },
    "estate": {
        "body": (
            "M28,150 L30,124 Q34,110 52,106 L146,100 Q168,72 200,64 L360,62 "
            "L410,64 Q436,66 442,86 L448,120 Q456,126 456,150 Z"
        ),
        "glass": [
            "M156,100 Q176,78 202,72 L242,72 L242,100 Z",
            "M252,72 L318,72 L318,100 L252,100 Z",
            "M328,72 L400,72 Q420,74 428,98 L328,100 Z",
        ],
        "wheels": [(120, 150), (372, 150)],
        "radius": 34,
    },
    "hatchback": {
        "body": (
            "M32,150 L34,124 Q38,110 56,106 L146,100 Q166,74 198,68 L300,66 "
            "Q334,70 350,96 L364,124 Q368,138 366,150 Z"
        ),
        "glass": [
            "M156,100 Q174,80 200,76 L238,76 L238,100 Z",
            "M248,76 L298,76 Q322,80 336,100 L248,100 Z",
        ],
        "wheels": [(118, 150), (322, 150)],
        "radius": 33,
    },
    "suv": {
        "body": (
            "M24,144 L26,112 Q30,96 50,92 L142,86 Q162,56 196,50 L354,48 "
            "L406,52 Q436,56 444,80 L452,112 Q460,120 458,144 Z"
        ),
        "glass": [
            "M152,86 Q170,64 196,58 L238,58 L238,86 Z",
            "M248,58 L314,58 L314,86 L248,86 Z",
            "M324,58 L396,60 Q418,64 428,86 L324,86 Z",
        ],
        "wheels": [(118, 146), (372, 146)],
        "radius": 42,
    },
    "coupe": {
        "body": (
            "M26,148 L28,122 Q32,108 50,104 L142,98 Q166,70 202,64 L280,62 "
            "Q340,72 400,102 L446,116 Q460,122 458,148 Z"
        ),
        "glass": [
            "M152,98 Q172,76 202,70 L240,70 L240,98 Z",
            "M250,70 L278,70 Q322,80 366,98 L250,98 Z",
        ],
        "wheels": [(116, 148), (370, 148)],
        "radius": 35,
    },
    "convertible": {
        "body": (
            "M26,148 L28,122 Q32,108 50,104 L142,98 Q164,76 196,72 L300,74 "
            "Q346,80 396,100 L446,114 Q460,120 458,148 Z"
        ),
        "glass": ["M150,98 Q170,78 198,74 L214,74 L206,98 Z"],
        "wheels": [(116, 148), (370, 148)],
        "radius": 35,
    },
    "van": {
        "body": (
            "M24,150 L26,116 Q30,96 48,88 L112,52 Q126,40 152,38 L406,38 "
            "Q438,40 446,64 L454,120 Q460,128 458,150 Z"
        ),
        "glass": [
            "M104,84 L146,50 L180,50 L180,84 Z",
            "M192,50 L266,50 L266,84 L192,84 Z",
            "M278,50 L404,50 Q424,52 428,84 L278,84 Z",
        ],
        "wheels": [(112, 150), (382, 150)],
        "radius": 36,
    },
    "pickup": {
        "body": (
            "M24,146 L26,114 Q30,98 50,94 L140,88 Q160,58 194,52 L290,50 "
            "Q318,54 330,90 L338,96 L338,84 L458,84 L458,146 Z"
        ),
        "glass": [
            "M150,88 Q168,64 194,60 L232,60 L232,88 Z",
            "M242,60 L288,60 Q308,64 316,88 L242,88 Z",
        ],
        "wheels": [(116, 148), (386, 148)],
        "radius": 38,
    },
}

_BODY_ALIASES = {
    "wagon": "estate",
    "kombi": "estate",
    "touring": "estate",
    "saloon": "sedan",
    "limousine": "sedan",
    "cabrio": "convertible",
    "roadster": "convertible",
    "mpv": "van",
    "minivan": "van",
    "crossover": "suv",
    "suv/off-road": "suv",
}

# Paint colours: (name, base, highlight). Highlight is the lit top surface.
PAINTS: List[Tuple[str, str, str]] = [
    ("Crna", "#1c2026", "#3a4150"),
    ("Bijela", "#e8ecf2", "#ffffff"),
    ("Siva", "#7b8494", "#a8b2c0"),
    ("Srebrna", "#b8c0cc", "#dde3ea"),
    ("Plava", "#1d4f8f", "#3b7dc8"),
    ("Tamnoplava", "#16305c", "#2b5490"),
    ("Crvena", "#a5182a", "#d43b4c"),
    ("Zelena", "#1f5f47", "#358a68"),
    ("Smeđa", "#5a4032", "#856050"),
    ("Bež", "#c2ab8c", "#e0cfb5"),
    ("Narančasta", "#c25612", "#e8822f"),
    ("Žuta", "#d9a908", "#f2c93d"),
]

_PAINT_BY_NAME = {name: (base, hi) for name, base, hi in PAINTS}


def normalise_body(body_type: str) -> str:
    key = (body_type or "").strip().lower()
    key = _BODY_ALIASES.get(key, key)
    return key if key in _PROFILES else "hatchback"


def paint_for(colour: str) -> Tuple[str, str]:
    return _PAINT_BY_NAME.get(colour, ("#7b8494", "#a8b2c0"))


def _seed(listing_id: str) -> int:
    return int(hashlib.sha256(listing_id.encode()).hexdigest()[:8], 16)


def render_svg(
    listing_id: str,
    body_type: str,
    colour: str,
    label: str = "",
    sublabel: str = "",
) -> str:
    """Return a standalone SVG string for one listing."""
    profile = _PROFILES[normalise_body(body_type)]
    base, highlight = paint_for(colour)
    rid = _seed(listing_id)
    # Backdrop hue drifts per listing so a results grid does not look like wallpaper.
    hue = rid % 360
    wheels = profile["wheels"]
    radius = profile["radius"]

    wheel_svg = "".join(
        f'<g><circle cx="{cx}" cy="{cy}" r="{radius}" fill="#15181d"/>'
        f'<circle cx="{cx}" cy="{cy}" r="{radius - 10}" fill="#cdd3dc"/>'
        f'<circle cx="{cx}" cy="{cy}" r="{radius - 17}" fill="#8d95a2"/>'
        f'<circle cx="{cx}" cy="{cy}" r="4" fill="#5b636f"/></g>'
        for cx, cy in wheels
    )
    glass_svg = "".join(
        f'<path d="{d}" fill="url(#glass{listing_id})" opacity="0.92"/>'
        for d in profile["glass"]
    )

    caption = ""
    if label:
        caption = (
            f'<text x="34" y="40" font-family="Inter,Segoe UI,system-ui,sans-serif" '
            f'font-size="21" font-weight="650" fill="#0f1319" opacity="0.82">{label}</text>'
        )
        if sublabel:
            caption += (
                f'<text x="34" y="62" font-family="Inter,Segoe UI,system-ui,sans-serif" '
                f'font-size="14" fill="#0f1319" opacity="0.5">{sublabel}</text>'
            )

    return f"""<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 480 240" width="480" height="240" role="img" aria-label="{label}">
  <defs>
    <linearGradient id="bg{listing_id}" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="hsl({hue},32%,88%)"/>
      <stop offset="100%" stop-color="hsl({(hue + 28) % 360},26%,74%)"/>
    </linearGradient>
    <linearGradient id="paint{listing_id}" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="{highlight}"/>
      <stop offset="52%" stop-color="{base}"/>
      <stop offset="100%" stop-color="{base}"/>
    </linearGradient>
    <linearGradient id="glass{listing_id}" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#dfe9f5"/>
      <stop offset="100%" stop-color="#8fa4bd"/>
    </linearGradient>
    <radialGradient id="shadow{listing_id}" cx="0.5" cy="0.5">
      <stop offset="0%" stop-color="#0b0e12" stop-opacity="0.42"/>
      <stop offset="100%" stop-color="#0b0e12" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="480" height="240" fill="url(#bg{listing_id})"/>
  <ellipse cx="240" cy="206" rx="205" ry="17" fill="url(#shadow{listing_id})"/>
  {caption}
  <path d="{profile['body']}" fill="url(#paint{listing_id})" stroke="#0f1319" stroke-opacity="0.28" stroke-width="2" stroke-linejoin="round"/>
  {glass_svg}
  {wheel_svg}
</svg>"""


def data_uri(svg: str) -> str:
    """Inline an SVG so listings stay self-contained in the JSON payload."""
    import base64

    return "data:image/svg+xml;base64," + base64.b64encode(svg.encode("utf-8")).decode("ascii")
