/* Client-side port of marketplace/search.py, lifestyle.py and vehicle_images.py.
 *
 * The demo page has no server, so the search parser, the ranking, the relaxation logic
 * and the lifestyle scorer all run in the browser against an embedded listing set. This
 * file mirrors the Python module by module; `demo/verify.py` runs the same queries and
 * profiles through both and fails if the two ever disagree.
 */

/* eslint-disable no-unused-vars */
const Engine = (() => {

// ================================================================= vehicle_images.py
const PROFILES = {
  sedan: {
    body: 'M28,150 L30,124 Q34,110 52,106 L146,100 Q168,72 200,66 L296,66 Q334,70 352,102 L438,110 Q456,114 456,132 L456,150 Z',
    glass: ['M156,100 Q176,78 202,74 L242,74 L242,100 Z', 'M252,74 L292,74 Q322,78 338,100 L252,100 Z'],
    wheels: [[120, 150], [368, 150]], radius: 34,
  },
  estate: {
    body: 'M28,150 L30,124 Q34,110 52,106 L146,100 Q168,72 200,64 L360,62 L410,64 Q436,66 442,86 L448,120 Q456,126 456,150 Z',
    glass: ['M156,100 Q176,78 202,72 L242,72 L242,100 Z', 'M252,72 L318,72 L318,100 L252,100 Z',
            'M328,72 L400,72 Q420,74 428,98 L328,100 Z'],
    wheels: [[120, 150], [372, 150]], radius: 34,
  },
  hatchback: {
    body: 'M32,150 L34,124 Q38,110 56,106 L146,100 Q166,74 198,68 L300,66 Q334,70 350,96 L364,124 Q368,138 366,150 Z',
    glass: ['M156,100 Q174,80 200,76 L238,76 L238,100 Z', 'M248,76 L298,76 Q322,80 336,100 L248,100 Z'],
    wheels: [[118, 150], [322, 150]], radius: 33,
  },
  suv: {
    body: 'M24,144 L26,112 Q30,96 50,92 L142,86 Q162,56 196,50 L354,48 L406,52 Q436,56 444,80 L452,112 Q460,120 458,144 Z',
    glass: ['M152,86 Q170,64 196,58 L238,58 L238,86 Z', 'M248,58 L314,58 L314,86 L248,86 Z',
            'M324,58 L396,60 Q418,64 428,86 L324,86 Z'],
    wheels: [[118, 146], [372, 146]], radius: 42,
  },
  coupe: {
    body: 'M26,148 L28,122 Q32,108 50,104 L142,98 Q166,70 202,64 L280,62 Q340,72 400,102 L446,116 Q460,122 458,148 Z',
    glass: ['M152,98 Q172,76 202,70 L240,70 L240,98 Z', 'M250,70 L278,70 Q322,80 366,98 L250,98 Z'],
    wheels: [[116, 148], [370, 148]], radius: 35,
  },
  convertible: {
    body: 'M26,148 L28,122 Q32,108 50,104 L142,98 Q164,76 196,72 L300,74 Q346,80 396,100 L446,114 Q460,120 458,148 Z',
    glass: ['M150,98 Q170,78 198,74 L214,74 L206,98 Z'],
    wheels: [[116, 148], [370, 148]], radius: 35,
  },
  van: {
    body: 'M24,150 L26,116 Q30,96 48,88 L112,52 Q126,40 152,38 L406,38 Q438,40 446,64 L454,120 Q460,128 458,150 Z',
    glass: ['M104,84 L146,50 L180,50 L180,84 Z', 'M192,50 L266,50 L266,84 L192,84 Z',
            'M278,50 L404,50 Q424,52 428,84 L278,84 Z'],
    wheels: [[112, 150], [382, 150]], radius: 36,
  },
  pickup: {
    body: 'M24,146 L26,114 Q30,98 50,94 L140,88 Q160,58 194,52 L290,50 Q318,54 330,90 L338,96 L338,84 L458,84 L458,146 Z',
    glass: ['M150,88 Q168,64 194,60 L232,60 L232,88 Z', 'M242,60 L288,60 Q308,64 316,88 L242,88 Z'],
    wheels: [[116, 148], [386, 148]], radius: 38,
  },
};

const PAINTS = {
  'Crna': ['#1c2026', '#3a4150'], 'Bijela': ['#e8ecf2', '#ffffff'],
  'Siva': ['#7b8494', '#a8b2c0'], 'Srebrna': ['#b8c0cc', '#dde3ea'],
  'Plava': ['#1d4f8f', '#3b7dc8'], 'Tamnoplava': ['#16305c', '#2b5490'],
  'Crvena': ['#a5182a', '#d43b4c'], 'Zelena': ['#1f5f47', '#358a68'],
  'Smeđa': ['#5a4032', '#856050'], 'Bež': ['#c2ab8c', '#e0cfb5'],
  'Narančasta': ['#c25612', '#e8822f'], 'Žuta': ['#d9a908', '#f2c93d'],
};

/* Mirrors the sha256-derived seed in Python only in spirit: the demo just needs a
 * stable per-listing number for the backdrop hue, and the id is already unique. */
function seedOf(id) {
  let hash = 0;
  for (let i = 0; i < id.length; i++) hash = (hash * 31 + id.charCodeAt(i)) >>> 0;
  return hash;
}

function renderSvg(id, bodyType, colour) {
  const profile = PROFILES[bodyType] || PROFILES.hatchback;
  const [base, highlight] = PAINTS[colour] || ['#7b8494', '#a8b2c0'];
  const hue = seedOf(id) % 360;
  const wheels = profile.wheels.map(([cx, cy]) => {
    const r = profile.radius;
    return `<circle cx="${cx}" cy="${cy}" r="${r}" fill="#15181d"/>
      <circle cx="${cx}" cy="${cy}" r="${r - 10}" fill="#cdd3dc"/>
      <circle cx="${cx}" cy="${cy}" r="${r - 17}" fill="#8d95a2"/>
      <circle cx="${cx}" cy="${cy}" r="4" fill="#5b636f"/>`;
  }).join('');
  const glass = profile.glass.map((d) => `<path d="${d}" fill="url(#g${id})" opacity="0.92"/>`).join('');

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 480 240" width="480" height="240">
    <defs>
      <linearGradient id="b${id}" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="hsl(${hue},32%,88%)"/>
        <stop offset="100%" stop-color="hsl(${(hue + 28) % 360},26%,74%)"/>
      </linearGradient>
      <linearGradient id="p${id}" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="${highlight}"/><stop offset="52%" stop-color="${base}"/>
        <stop offset="100%" stop-color="${base}"/>
      </linearGradient>
      <linearGradient id="g${id}" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#dfe9f5"/><stop offset="100%" stop-color="#8fa4bd"/>
      </linearGradient>
      <radialGradient id="s${id}" cx="0.5" cy="0.5">
        <stop offset="0%" stop-color="#0b0e12" stop-opacity="0.42"/>
        <stop offset="100%" stop-color="#0b0e12" stop-opacity="0"/>
      </radialGradient>
    </defs>
    <rect width="480" height="240" fill="url(#b${id})"/>
    <ellipse cx="240" cy="206" rx="205" ry="17" fill="url(#s${id})"/>
    <path d="${profile.body}" fill="url(#p${id})" stroke="#0f1319" stroke-opacity="0.28"
          stroke-width="2" stroke-linejoin="round"/>
    ${glass}${wheels}
  </svg>`;
}

function imageFor(listing) {
  return 'data:image/svg+xml;charset=utf-8,' +
    encodeURIComponent(renderSvg(listing.id, listing.body_type, listing.colour));
}

// ================================================================= search.py vocabulary
const FUEL_WORDS = {
  diesel: 'diesel', dizel: 'diesel', tdi: 'diesel', cdi: 'diesel', hdi: 'diesel',
  petrol: 'petrol', benzin: 'petrol', benzinac: 'petrol', gasoline: 'petrol', tsi: 'petrol',
  hybrid: 'hybrid', hibrid: 'hybrid', hibridni: 'hybrid',
  phev: 'phev', plugin: 'phev', 'plug-in': 'phev', prikljucni: 'phev',
  electric: 'electric', elektricni: 'electric', elektro: 'electric', struja: 'electric',
  ev: 'electric', bev: 'electric',
  lpg: 'lpg', plin: 'lpg', autoplin: 'lpg', cng: 'cng', metan: 'cng',
};

const BODY_WORDS = {
  hatchback: 'hatchback', hecbek: 'hatchback', petvrata: 'hatchback',
  sedan: 'sedan', limuzina: 'sedan', saloon: 'sedan', berlina: 'sedan',
  estate: 'estate', karavan: 'estate', kombi: 'estate', wagon: 'estate',
  touring: 'estate', avant: 'estate', variant: 'estate', sportwagon: 'estate',
  suv: 'suv', terenac: 'suv', terenko: 'suv', crossover: 'suv', gelandewagen: 'suv',
  coupe: 'coupe', kupe: 'coupe',
  convertible: 'convertible', kabriolet: 'convertible', kabrio: 'convertible',
  cabrio: 'convertible', roadster: 'convertible', spider: 'convertible',
  van: 'van', monovolumen: 'van', minivan: 'van', transporter: 'van', bus: 'van',
  pickup: 'pickup', 'pick-up': 'pickup', kamionet: 'pickup',
};

const TRANSMISSION_WORDS = {
  automatik: 'automatic', automatic: 'automatic', automat: 'automatic',
  automatski: 'automatic', dsg: 'automatic', tiptronic: 'automatic',
  steptronic: 'automatic', 's-tronic': 'automatic', stronic: 'automatic',
  manual: 'manual', rucni: 'manual', manualni: 'manual', schaltgetriebe: 'manual',
  manuelni: 'manual', '6brzina': 'manual',
};

const DRIVE_WORDS = {
  '4x4': 'awd', awd: 'awd', quattro: 'awd', xdrive: 'awd', '4motion': 'awd',
  '4matic': 'awd', allrad: 'awd', pogonnasvecetiri: 'awd', 'sh-awd': 'awd',
  fwd: 'fwd', prednji: 'fwd', rwd: 'rwd', straznji: 'rwd', zadnji: 'rwd',
};

const CONDITION_WORDS = {
  novo: 'new', novi: 'new', nov: 'new', new: 'new', neuwagen: 'new',
  rabljeno: 'used', rabljeni: 'used', polovni: 'used', used: 'used',
  gebraucht: 'used', koristeno: 'used',
};

const SELLER_WORDS = {
  privatno: 'private', privatni: 'private', private: 'private', privat: 'private',
  diler: 'dealer', dealer: 'dealer', salon: 'dealer', trgovac: 'dealer',
  handler: 'dealer', autokuca: 'dealer',
};

const EQUIPMENT_WORDS = {
  'vucna kuka': 'Vučna kuka', kuka: 'Vučna kuka', anhangerkupplung: 'Vučna kuka',
  'grijana sjedala': 'Grijana sjedala', 'grijanje sjedala': 'Grijana sjedala',
  panorama: 'Panorama krov', 'panoramski krov': 'Panorama krov', sunroof: 'Panorama krov',
  koza: 'Kožna sjedala', 'kozna sjedala': 'Kožna sjedala', leder: 'Kožna sjedala',
  navigacija: 'Navigacija', navi: 'Navigacija', gps: 'Navigacija',
  carplay: 'Apple CarPlay', 'apple carplay': 'Apple CarPlay', 'android auto': 'Android Auto',
  kamera: 'Kamera unatrag', 'parkirna kamera': 'Kamera unatrag', 'rikverc kamera': 'Kamera unatrag',
  senzori: 'Parkirni senzori', 'parking senzori': 'Parkirni senzori',
  tempomat: 'Tempomat', 'adaptivni tempomat': 'Adaptivni tempomat',
  led: 'LED svjetla', matrix: 'Matrix LED',
  isofix: 'Isofix', 'zimske gume': 'Zimske gume', servisna: 'Servisna knjiga',
  'servisna knjiga': 'Servisna knjiga', 'head-up': 'Head-up display', hud: 'Head-up display',
  'alu felge': 'Alu felge', felge: 'Alu felge',
};

const SOFT_WORDS = {
  jeftin: 'cheap', jeftino: 'cheap', povoljno: 'cheap', povoljan: 'cheap',
  cheap: 'cheap', budget: 'cheap', gunstig: 'cheap', bezveze: 'cheap',
  'malo km': 'low_km', malokm: 'low_km', 'malo kilometara': 'low_km',
  'low mileage': 'low_km', 'wenig km': 'low_km',
  novije: 'recent', novijih: 'recent', recent: 'recent', mlado: 'recent',
  ekonomicno: 'economical', stedljivo: 'economical', economical: 'economical',
  stedljiv: 'economical', sparsam: 'economical',
  gradski: 'city', grad: 'city', gradsku: 'city', city: 'city', stadt: 'city',
  obiteljski: 'family', obitelj: 'family', family: 'family', familien: 'family',
  brz: 'fast', brzo: 'fast', sportski: 'fast', fast: 'fast', sport: 'fast',
  pouzdan: 'reliable', pouzdano: 'reliable', reliable: 'reliable',
  'bogato opremljen': 'loaded', 'full oprema': 'loaded', loaded: 'loaded', full: 'loaded',
};

const STOPWORDS = new Set([
  'i', 'a', 'u', 'na', 'za', 'od', 'do', 'sa', 's', 'je', 'the', 'and', 'or', 'with',
  'auto', 'automobil', 'car', 'vozilo', 'auta', 'trazim', 'trazi', 'zelim', 'kupujem',
  'ili', 'kn', 'eur', 'eura', 'euro', '€', 'km', 'kilometara', 'godina', 'god', 'g',
  'ks', 'hp', 'kw', 'der', 'die', 'das', 'ein', 'eine', 'suche', 'ist', 'im', 'am',
]);

const FUEL_LABELS = {
  petrol: 'Benzin', diesel: 'Dizel', hybrid: 'Hibrid', phev: 'Plug-in hibrid',
  electric: 'Električni', lpg: 'Plin (LPG)', cng: 'Plin (CNG)',
};
const BODY_LABELS = {
  hatchback: 'Hatchback', sedan: 'Limuzina', estate: 'Karavan', suv: 'SUV / Terenac',
  coupe: 'Coupé', convertible: 'Kabriolet', van: 'Kombi / Monovolumen', pickup: 'Pickup',
};

const MAKE_ALIASES = {
  'Mercedes-Benz': ['mercedes', 'merc', 'mb'],
  'Volkswagen': ['vw', 'folcika'],
  'Škoda': ['skoda'],
  'Land Rover': ['landrover'],
};

// ================================================================= text helpers
function stripAccents(text) {
  return (text || '')
    .replace(/đ/g, 'dj').replace(/Đ/g, 'Dj').replace(/ß/g, 'ss')
    .normalize('NFD').replace(/[̀-ͯ]/g, '');
}
const norm = (text) => stripAccents(text).toLowerCase().trim();
const escRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const fmtThousands = (n) => Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');

const NUM = '(\\d[\\d\\.\\s,]*\\d|\\d)';

function toNumber(raw) {
  let cleaned = String(raw).trim().toLowerCase().replace(/\s/g, '');
  let multiplier = 1;
  const suffix = cleaned.match(/(k|tis|tisuca|tkm)$/);
  if (suffix) { cleaned = cleaned.slice(0, -suffix[0].length); multiplier = 1000; }
  const decimalTail = cleaned.split('.')[1];
  if (!(cleaned.split('.').length === 2 && decimalTail.length <= 2 && multiplier > 1)) {
    cleaned = cleaned.replace(/\./g, '').replace(/,/g, '');
  }
  const value = parseFloat(cleaned);
  return Number.isNaN(value) ? null : value * multiplier;
}

// ================================================================= parse_query
let CATALOG = [];      // filled by Engine.init
let CITY_INDEX = {};
let MAKES = [];

function makeAliases(make) {
  return [norm(make), ...(MAKE_ALIASES[make] || [])];
}

function parseQuery(raw) {
  const parsed = { filters: {}, chips: [], soft: [], keywords: [] };
  if (!raw || !raw.trim()) return parsed;

  const add = (key, value, label) => {
    if (['make', 'model', 'fuel', 'body_type', 'equipment'].includes(key)) {
      parsed.filters[key] = parsed.filters[key] || [];
      if (!parsed.filters[key].includes(value)) parsed.filters[key].push(value);
    } else {
      parsed.filters[key] = value;
    }
    parsed.chips.push({ key, value: String(value), label });
  };

  const text = norm(raw);
  let working = text;
  const consume = (pattern) => { working = working.replace(new RegExp(pattern, 'g'), ' '); };

  // --- mileage (before price: the km unit is the only disambiguator) -------------
  let m = working.match(new RegExp(`(?:do|under|max|maks|bis|ispod|manje od)?\\s*${NUM}\\s*(?:tis\\.?\\s*)?km\\b`));
  if (m) {
    let value = toNumber(m[1]);
    if (value) {
      if (value < 1000) value *= 1000;
      add('mileage_max', Math.round(value), `do ${fmtThousands(value)} km`);
      consume(escRe(m[0]));
    }
  }

  // --- price ranges ---------------------------------------------------------------
  m = working.match(new RegExp(`(?:od|from|between|izmedju|zwischen)\\s*${NUM}\\s*(?:eur|€|e)?\\s*(?:do|to|-|–|bis)\\s*${NUM}\\s*(?:eur|€|e)\\b`))
    || working.match(new RegExp(`${NUM}\\s*(?:-|–|do|bis|to)\\s*${NUM}\\s*(?:eur|€)\\b`));
  if (m) {
    let lo = toNumber(m[1]), hi = toNumber(m[2]);
    if (lo && hi) {
      if (lo > hi) [lo, hi] = [hi, lo];
      add('price_min', Math.round(lo), `od ${fmtThousands(lo)} €`);
      add('price_max', Math.round(hi), `do ${fmtThousands(hi)} €`);
      consume(escRe(m[0]));
    }
  }

  if (parsed.filters.price_max === undefined) {
    m = working.match(new RegExp(`(?:do|under|max|maks|bis|ispod|manje od)\\s*${NUM}\\s*(?:eur|€|e|k)?\\b`));
    if (m) {
      const value = toNumber(m[1]);
      if (value && !(value >= 1990 && value <= 2030)) {
        add('price_max', Math.round(value), `do ${fmtThousands(value)} €`);
        consume(escRe(m[0]));
      }
    }
  }

  if (parsed.filters.price_min === undefined) {
    m = working.match(new RegExp(`(?:preko|iznad|over|above|from|uber)\\s*${NUM}\\s*(?:eur|€)\\b`));
    if (m) {
      const value = toNumber(m[1]);
      if (value) {
        add('price_min', Math.round(value), `od ${fmtThousands(value)} €`);
        consume(escRe(m[0]));
      }
    }
  }

  // --- year ------------------------------------------------------------------------
  m = working.match(/(?:od|ab|from|novije od|nakon|after|poslije)\s*(19[89]\d|20[0-3]\d)/);
  if (m) { add('year_min', Number(m[1]), `od ${m[1]}.`); consume(escRe(m[0])); }
  m = working.match(/(19[89]\d|20[0-3]\d)\s*\+/);
  if (m && parsed.filters.year_min === undefined) {
    add('year_min', Number(m[1]), `od ${m[1]}.`); consume(escRe(m[0]));
  }
  m = working.match(/(?:do|bis|until|prije|before)\s*(19[89]\d|20[0-3]\d)/);
  if (m) { add('year_max', Number(m[1]), `do ${m[1]}.`); consume(escRe(m[0])); }
  if (parsed.filters.year_min === undefined && parsed.filters.year_max === undefined) {
    m = working.match(/\b(19[89]\d|20[0-3]\d)\b/);
    if (m) { add('year_min', Number(m[1]), `od ${m[1]}.`); consume(escRe(m[0])); }
  }

  // --- power -----------------------------------------------------------------------
  m = working.match(new RegExp(`(?:od|preko|min|iznad|ab)?\\s*${NUM}\\s*(?:ks|hp|ps|konja)\\b`));
  if (m) {
    const value = toNumber(m[1]);
    if (value && value >= 40 && value <= 1200) {
      add('power_min', Math.round(value), `od ${Math.round(value)} KS`);
      consume(escRe(m[0]));
    }
  }

  // --- seats -----------------------------------------------------------------------
  m = working.match(/(\d)\s*(?:sjedal|sjedista|sitze|seats|osoba|mjesta)/);
  if (m) { add('seats_min', Number(m[1]), `${m[1]}+ sjedala`); consume(escRe(m[0])); }

  // --- location --------------------------------------------------------------------
  for (const cityKey of Object.keys(CITY_INDEX)) {
    const stem = norm(cityKey).slice(0, Math.max(4, cityKey.length - 2));
    if (new RegExp(`\\b${escRe(stem)}\\w*`).test(working)) {
      let radius = 100;
      const rm = text.match(new RegExp(`${NUM}\\s*km\\s*(?:od|oko|around|von)`));
      if (rm) { const rv = toNumber(rm[1]); if (rv) radius = Math.round(rv); }
      add('near', CITY_INDEX[cityKey].name, `blizu: ${CITY_INDEX[cityKey].name}`);
      parsed.filters.radius_km = radius;
      consume(`\\b(blizu|kod|u|oko|near|around|in)?\\s*${escRe(stem)}\\w*`);
      break;
    }
  }

  // --- multi-word vocabularies (longest first) --------------------------------------
  for (const phrase of Object.keys(EQUIPMENT_WORDS).sort((a, b) => b.length - a.length)) {
    if (phrase.includes(' ') && working.includes(phrase)) {
      add('equipment', EQUIPMENT_WORDS[phrase], EQUIPMENT_WORDS[phrase]);
      consume(escRe(phrase));
    }
  }
  for (const phrase of Object.keys(SOFT_WORDS).sort((a, b) => b.length - a.length)) {
    if (phrase.includes(' ') && working.includes(phrase)) {
      if (!parsed.soft.includes(SOFT_WORDS[phrase])) parsed.soft.push(SOFT_WORDS[phrase]);
      consume(escRe(phrase));
    }
  }

  // --- makes and models --------------------------------------------------------------
  const byModelLength = [...CATALOG].sort((a, b) => b.model.length - a.model.length);
  for (const entry of byModelLength) {
    const modelNorm = norm(entry.model);
    if (modelNorm.length >= 3 && new RegExp(`\\b${escRe(modelNorm)}\\b`).test(working)) {
      add('model', entry.model, entry.model);
      add('make', entry.make, entry.make);
      consume(`\\b${escRe(modelNorm)}\\b`);
      for (const alias of makeAliases(entry.make)) consume(`\\b${escRe(alias)}\\b`);
      break;
    }
  }
  if (parsed.filters.make === undefined) {
    outer:
    for (const make of [...MAKES].sort((a, b) => b.length - a.length)) {
      for (const alias of makeAliases(make)) {
        if (new RegExp(`\\b${escRe(alias)}\\b`).test(working)) {
          add('make', make, make);
          consume(`\\b${escRe(alias)}\\b`);
          break outer;
        }
      }
    }
  }

  // --- single tokens -------------------------------------------------------------------
  const tokens = working.match(/[a-z0-9\-.!]+/g) || [];
  for (const token of tokens) {
    if (FUEL_WORDS[token]) {
      const fuel = FUEL_WORDS[token];
      if (!(parsed.filters.fuel || []).includes(fuel)) add('fuel', fuel, FUEL_LABELS[fuel] || fuel);
    } else if (BODY_WORDS[token]) {
      const body = BODY_WORDS[token];
      if (!(parsed.filters.body_type || []).includes(body)) add('body_type', body, BODY_LABELS[body] || body);
    } else if (TRANSMISSION_WORDS[token] && parsed.filters.transmission === undefined) {
      const value = TRANSMISSION_WORDS[token];
      add('transmission', value, value === 'automatic' ? 'Automatik' : 'Ručni');
    } else if (DRIVE_WORDS[token] && parsed.filters.drive === undefined) {
      const value = DRIVE_WORDS[token];
      add('drive', value, { awd: '4x4 / AWD', fwd: 'Prednji pogon', rwd: 'Stražnji pogon' }[value]);
    } else if (CONDITION_WORDS[token] && parsed.filters.condition === undefined) {
      const value = CONDITION_WORDS[token];
      add('condition', value, value === 'new' ? 'Novo' : 'Rabljeno');
    } else if (SELLER_WORDS[token] && parsed.filters.seller_type === undefined) {
      const value = SELLER_WORDS[token];
      add('seller_type', value, value === 'dealer' ? 'Diler' : 'Privatni prodavač');
    } else if (EQUIPMENT_WORDS[token]) {
      const equip = EQUIPMENT_WORDS[token];
      if (!(parsed.filters.equipment || []).includes(equip)) add('equipment', equip, equip);
    } else if (SOFT_WORDS[token]) {
      if (!parsed.soft.includes(SOFT_WORDS[token])) parsed.soft.push(SOFT_WORDS[token]);
    } else if (!STOPWORDS.has(token) && token.length > 2 && !/^\d+$/.test(token)) {
      parsed.keywords.push(token);
    }
  }

  // Drop leftovers that are only fragments of something already recognised.
  const chipStems = new Set();
  for (const chip of parsed.chips) {
    for (const word of norm(chip.label).match(/[a-z0-9]+/g) || []) {
      if (word.length >= 4) chipStems.add(word.slice(0, 4));
    }
  }
  parsed.keywords = parsed.keywords.filter((kw) => !(kw.length >= 4 && chipStems.has(kw.slice(0, 4))));

  return parsed;
}

// ================================================================= filtering
function haversine(lat1, lon1, lat2, lon2) {
  const r = 6371, rad = Math.PI / 180;
  const dp = (lat2 - lat1) * rad, dl = (lon2 - lon1) * rad;
  const a = Math.sin(dp / 2) ** 2 +
    Math.cos(lat1 * rad) * Math.cos(lat2 * rad) * Math.sin(dl / 2) ** 2;
  return 2 * r * Math.asin(Math.sqrt(a));
}

function matches(l, f) {
  if (f.make?.length && !f.make.includes(l.make)) return false;
  if (f.model?.length && !f.model.includes(l.model)) return false;
  if (f.body_type?.length && !f.body_type.includes(l.body_type)) return false;
  if (f.fuel?.length && !f.fuel.includes(l.fuel)) return false;
  if (f.transmission && l.transmission !== f.transmission) return false;
  if (f.drive && l.drive !== f.drive) return false;
  if (f.condition && l.condition !== f.condition) return false;
  if (f.seller_type && l.seller.type !== f.seller_type) return false;
  if (f.price_min != null && l.price_eur < f.price_min) return false;
  if (f.price_max != null && l.price_eur > f.price_max) return false;
  if (f.year_min != null && l.year < f.year_min) return false;
  if (f.year_max != null && l.year > f.year_max) return false;
  if (f.mileage_max != null && l.mileage_km > f.mileage_max) return false;
  if (f.power_min != null && l.power_hp < f.power_min) return false;
  if (f.seats_min != null && l.seats < f.seats_min) return false;
  if (f.equipment?.length && !f.equipment.every((e) => l.equipment.includes(e))) return false;
  if (f.near) {
    const origin = CITY_INDEX[norm(f.near)];
    if (origin && haversine(origin.lat, origin.lon, l.seller.lat, l.seller.lon) > (f.radius_km ?? 100)) {
      return false;
    }
  }
  if (f.accident_free && !l.accident_free) return false;
  if (f.service_history && !l.service_history) return false;
  return true;
}

function keywordScore(l, keywords) {
  if (!keywords.length) return 0;
  const hay = norm([l.title, l.variant, l.description, l.equipment.join(' '), l.colour, l.seller.city].join(' '));
  return keywords.filter((kw) => hay.includes(kw)).length / keywords.length;
}

function softScore(l, soft, pool) {
  if (!soft.length) return 0;
  const prices = pool.map((x) => x.price_eur);
  const pMin = Math.min(...prices), pMax = Math.max(...prices);
  const span = Math.max(pMax - pMin, 1);
  let score = 0;
  for (const tag of soft) {
    if (tag === 'cheap') score += 1 - (l.price_eur - pMin) / span;
    else if (tag === 'low_km') score += Math.max(0, 1 - l.mileage_km / 200000);
    else if (tag === 'recent') score += Math.max(0, 1 - (2026 - l.year) / 15);
    else if (tag === 'economical') {
      score += l.fuel === 'electric' ? 1 : Math.max(0, 1 - (l.consumption - 3.5) / 7);
    } else if (tag === 'family') {
      score += Math.min(1, (l.seats / 7) * 0.5 + (l.cargo_l / 800) * 0.5);
    } else if (tag === 'fast') score += Math.min(1, l.power_hp / 400);
    else if (tag === 'reliable') score += Math.max(0, (l.reliability - 3) / 2);
    else if (tag === 'loaded') score += Math.min(1, l.equipment.length / 20);
    else if (tag === 'city') {
      const compact = Math.max(0, 1 - (l.length_mm - 3500) / 1800);
      score += compact * 0.6 + (['electric', 'hybrid', 'petrol'].includes(l.fuel) ? 0.4 : 0);
    }
  }
  return score / soft.length;
}

const RELAX_ORDER = [
  ['equipment', 'opremu'], ['drive', 'tip pogona'], ['power_min', 'minimalnu snagu'],
  ['transmission', 'vrstu mjenjača'], ['seller_type', 'tip prodavača'], ['near', 'lokaciju'],
  ['mileage_max', 'ograničenje kilometraže'], ['year_min', 'ograničenje godišta'],
  ['seats_min', 'broj sjedala'], ['condition', 'stanje vozila'], ['price_max', 'gornju cijenu'],
  ['fuel', 'vrstu goriva'], ['body_type', 'tip karoserije'], ['model', 'model'], ['make', 'marku'],
];

const isSet = (v) => !(v === null || v === undefined || v === '' || (Array.isArray(v) && !v.length));

function relaxations(listings, filters, maxSuggestions = 3) {
  const out = [];
  const active = RELAX_ORDER.filter(([key]) => isSet(filters[key]));

  for (const [key, label] of active) {
    const trial = { ...filters };
    delete trial[key];
    if (key === 'near') delete trial.radius_km;
    const total = listings.filter((l) => matches(l, trial)).length;
    if (total) out.push({ drop: key, label, dropped_value: filters[key], total });
  }
  out.sort((a, b) => b.total - a.total);

  if ((!out.length || out[0].total < 5) && active.length >= 2) {
    const pairs = [];
    for (let i = 0; i < active.length; i++) {
      for (let j = i + 1; j < active.length; j++) {
        const [keyA, labelA] = active[i], [keyB, labelB] = active[j];
        const trial = { ...filters };
        delete trial[keyA]; delete trial[keyB];
        if (keyA === 'near' || keyB === 'near') delete trial.radius_km;
        const total = listings.filter((l) => matches(l, trial)).length;
        if (total >= 5) {
          pairs.push({
            drop: [keyA, keyB], label: `${labelA} i ${labelB}`,
            dropped_value: [filters[keyA], filters[keyB]], total,
          });
        }
      }
    }
    pairs.sort((a, b) => b.total - a.total);
    out.push(...pairs.slice(0, 2));
  }

  if (!out.length && active.length) {
    const dropped = [], labels = [], trial = { ...filters };
    for (const [key, label] of active) {
      delete trial[key];
      if (key === 'near') delete trial.radius_km;
      dropped.push(key); labels.push(label);
      const total = listings.filter((l) => matches(l, trial)).length;
      if (total) {
        out.push({
          drop: [...dropped], label: labels.join(', '),
          dropped_value: dropped.map((k) => filters[k]), total,
        });
        break;
      }
    }
  }
  return out.slice(0, maxSuggestions);
}

function diversify(scored, penalty = 0.3, window = 60) {
  const remaining = [...scored];
  const placed = new Map();
  const out = [];
  while (remaining.length) {
    let bestIndex = 0, bestValue = -Infinity;
    const limit = Math.min(window, remaining.length);
    for (let i = 0; i < limit; i++) {
      const [score, listing] = remaining[i];
      const key = `${listing.make}|${listing.model}`;
      const adjusted = score - penalty * (placed.get(key) || 0);
      if (adjusted > bestValue) { bestValue = adjusted; bestIndex = i; }
    }
    const [, listing] = remaining.splice(bestIndex, 1)[0];
    const key = `${listing.make}|${listing.model}`;
    placed.set(key, (placed.get(key) || 0) + 1);
    out.push(listing);
  }
  return out;
}

const SORTS = {
  price_asc: (a, b) => a.price_eur - b.price_eur,
  price_desc: (a, b) => b.price_eur - a.price_eur,
  mileage_asc: (a, b) => a.mileage_km - b.mileage_km,
  year_desc: (a, b) => b.year - a.year,
  newest: (a, b) => a.posted_at.localeCompare(b.posted_at),
  power_desc: (a, b) => b.power_hp - a.power_hp,
};

function buildFacets(pool) {
  const tally = (key) => {
    const counts = {};
    for (const l of pool) counts[l[key]] = (counts[l[key]] || 0) + 1;
    return Object.fromEntries(Object.entries(counts).sort((a, b) => b[1] - a[1]));
  };
  const prices = pool.map((l) => l.price_eur).sort((a, b) => a - b);
  return {
    make: tally('make'), body_type: tally('body_type'), fuel: tally('fuel'),
    transmission: tally('transmission'),
    price_min: prices[0] || 0, price_max: prices[prices.length - 1] || 0,
    price_median: prices[Math.floor(prices.length / 2)] || 0,
  };
}

function search(listings, query = '', extraFilters = null, sort = 'relevance', limit = 24, offset = 0) {
  const parsed = parseQuery(query);
  const filters = { ...parsed.filters };
  for (const [key, value] of Object.entries(extraFilters || {})) {
    if (isSet(value)) filters[key] = value;
  }

  const pool = listings.filter((l) => matches(l, filters));

  const posted = [...new Set(pool.map((l) => l.posted_at))].sort();
  const rankByDate = new Map(posted.map((day, i) => [day, i]));
  const span = Math.max(posted.length - 1, 1);

  const origin = filters.near ? CITY_INDEX[norm(filters.near)] : null;
  const scored = pool.map((listing) => {
    let relevance = 0;
    relevance += keywordScore(listing, parsed.keywords) * 3;
    relevance += softScore(listing, parsed.soft, pool) * 2;
    relevance += ((rankByDate.get(listing.posted_at) || 0) / span) * 0.9;
    relevance += (listing.reliability - 3.5) * 0.15;
    relevance += listing.service_history ? 0.2 : 0;
    relevance += listing.accident_free ? 0.2 : 0;
    relevance += listing.seller.type === 'dealer' ? 0.15 : 0;
    let item = listing;
    if (origin) {
      const distance = haversine(origin.lat, origin.lon, listing.seller.lat, listing.seller.lon);
      item = { ...listing, distance_km: Math.round(distance) };
      relevance += Math.max(0, 1 - distance / Math.max(filters.radius_km ?? 100, 1)) * 0.6;
    }
    return [relevance, item];
  });

  let ordered;
  if (sort === 'relevance') {
    scored.sort((a, b) => (b[0] - a[0]) || (a[1].price_eur - b[1].price_eur));
    ordered = diversify(scored);
  } else {
    ordered = scored.map(([, l]) => l);
    if (SORTS[sort]) ordered.sort(SORTS[sort]);
  }

  const payload = {
    total: ordered.length, offset, limit,
    results: ordered.slice(offset, offset + limit),
    understood: { filters: parsed.filters, chips: parsed.chips, soft: parsed.soft, keywords: parsed.keywords },
    facets: buildFacets(pool),
    relaxations: [], fallback: null,
  };

  if (!ordered.length && Object.keys(filters).length) {
    const options = relaxations(listings, filters);
    payload.relaxations = options;
    if (options.length) {
      const best = options.reduce((a, b) => (b.total > a.total ? b : a));
      const dropped = Array.isArray(best.drop) ? best.drop : [best.drop];
      const trial = { ...filters };
      dropped.forEach((key) => delete trial[key]);
      if (dropped.includes('near')) delete trial.radius_km;
      const widened = search(listings, '', trial, sort, limit, 0);
      payload.fallback = { dropped, label: best.label, total: widened.total, results: widened.results };
      payload.facets = widened.facets;
    }
  }
  return payload;
}

function suggest(listings, prefix, limit = 8) {
  const p = norm(prefix);
  if (!p) return [];
  const out = [], seen = new Set();
  for (const entry of CATALOG) {
    const full = `${entry.make} ${entry.model}`;
    if (norm(full).includes(p) && !seen.has(full)) {
      seen.add(full);
      const count = listings.filter((l) => l.make === entry.make && l.model === entry.model).length;
      if (count) out.push({ text: full, type: 'model', hint: `${count} oglasa` });
    }
  }
  for (const make of MAKES) {
    if (norm(make).startsWith(p) && !seen.has(make)) {
      seen.add(make);
      const count = listings.filter((l) => l.make === make).length;
      if (count) out.push({ text: make, type: 'make', hint: `${count} oglasa` });
    }
  }
  const templates = [
    'karavan do 15000 eur dizel automatik',
    'obiteljski suv 7 sjedala 4x4',
    'električni auto malo km',
    'jeftin gradski auto do 8000 eur',
    'bmw karavan od 2018 blizu Zagreba',
  ];
  for (const tmpl of templates) {
    if (norm(tmpl).includes(p) && out.length < limit) {
      out.push({ text: tmpl, type: 'query', hint: 'pametna pretraga' });
    }
  }
  return out.slice(0, limit);
}

// ================================================================= lifestyle.py
const WIZARD = [
  { id: 'household', question: 'Tko najčešće putuje s tobom?',
    help: 'Određuje koliko sjedala i prostora ti stvarno treba.', type: 'single',
    options: [
      { value: 'solo', label: 'Uglavnom sam' }, { value: 'couple', label: 'U dvoje' },
      { value: 'small_family', label: 'Obitelj, 1–2 djece' },
      { value: 'large_family', label: 'Obitelj, 3+ djece' },
      { value: 'crew', label: 'Često vozim veće društvo' },
    ] },
  { id: 'primary_use', question: 'Kako najviše koristiš auto?',
    help: 'Ovo najviše utječe na to koji pogon ti se isplati.', type: 'single',
    options: [
      { value: 'city', label: 'Gradska vožnja i parkiranje' },
      { value: 'commute', label: 'Dnevna migracija na posao' },
      { value: 'highway', label: 'Duge relacije autocestom' },
      { value: 'mixed', label: 'Kombinirano, svega pomalo' },
      { value: 'work', label: 'Za posao — prijevoz alata/robe' },
      { value: 'weekend', label: 'Vikendom i za izlete' },
    ] },
  { id: 'annual_km', question: 'Koliko kilometara godišnje prijeđeš?',
    help: 'Ispod 10.000 km dizel se rijetko isplati, iznad 25.000 gotovo uvijek.', type: 'single',
    options: [
      { value: 'under_8k', label: 'Manje od 8.000 km' }, { value: '8_15k', label: '8.000 – 15.000 km' },
      { value: '15_25k', label: '15.000 – 25.000 km' }, { value: '25_40k', label: '25.000 – 40.000 km' },
      { value: 'over_40k', label: 'Više od 40.000 km' },
    ] },
  { id: 'parking', question: 'Gdje auto najčešće stoji?',
    help: 'Bez mjesta za punjenje električni auto gubi većinu prednosti.', type: 'single',
    options: [
      { value: 'tight_street', label: 'Uska gradska ulica' },
      { value: 'public', label: 'Javni parking / parkirna kuća' },
      { value: 'driveway', label: 'Vlastito dvorište' },
      { value: 'garage_charger', label: 'Garaža s mogućnošću punjenja' },
    ] },
  { id: 'cargo', question: 'Što redovito prevoziš?', help: 'Možeš odabrati više stvari.', type: 'multi',
    options: [
      { value: 'none', label: 'Ništa posebno' }, { value: 'stroller', label: 'Dječja kolica' },
      { value: 'dog', label: 'Psa' }, { value: 'sports', label: 'Bicikle, skije, opremu' },
      { value: 'tools', label: 'Alat i materijal' }, { value: 'luggage', label: 'Puno prtljage na putovanjima' },
    ] },
  { id: 'terrain', question: 'Kakvim terenom voziš?',
    help: 'Zimski uvjeti i makadam mijenjaju potrebu za pogonom i klirensom.', type: 'single',
    options: [
      { value: 'urban', label: 'Grad i asfalt' }, { value: 'hills', label: 'Brdovito područje' },
      { value: 'snow', label: 'Snijeg i led zimi' }, { value: 'gravel', label: 'Makadam, šumski putevi' },
      { value: 'offroad', label: 'Pravi off-road' },
    ] },
  { id: 'towing', question: 'Vučeš li prikolicu?', type: 'single',
    options: [
      { value: 'no', label: 'Ne' }, { value: 'light', label: 'Povremeno laganu prikolicu' },
      { value: 'heavy', label: 'Redovito kamp-kućicu ili teret' },
    ] },
  { id: 'budget', question: 'Koliki ti je budžet?',
    help: 'Gledamo i cijenu i procijenjeni trošak držanja kroz 3 godine.', type: 'budget',
    options: [
      { value: 8000, label: 'do 8.000 €' }, { value: 15000, label: 'do 15.000 €' },
      { value: 25000, label: 'do 25.000 €' }, { value: 40000, label: 'do 40.000 €' },
      { value: 70000, label: 'do 70.000 €' }, { value: 200000, label: 'bez ograničenja' },
    ] },
  { id: 'priorities', question: 'Što ti je najvažnije?',
    help: 'Odaberi do tri stvari — one dobivaju najveću težinu.', type: 'multi', max: 3,
    options: [
      { value: 'running_costs', label: 'Niski troškovi držanja' }, { value: 'reliability', label: 'Pouzdanost' },
      { value: 'comfort', label: 'Udobnost' }, { value: 'performance', label: 'Performanse' },
      { value: 'eco', label: 'Niska emisija' }, { value: 'safety', label: 'Sigurnost' },
      { value: 'tech', label: 'Tehnologija i oprema' }, { value: 'space', label: 'Prostor' },
    ] },
  { id: 'driving_style', question: 'Kako voziš?', type: 'single',
    options: [
      { value: 'calm', label: 'Mirno i ekonomično' }, { value: 'normal', label: 'Normalno' },
      { value: 'dynamic', label: 'Dinamično, volim snagu' },
    ] },
];

const ANNUAL_KM = { under_8k: 6000, '8_15k': 11500, '15_25k': 20000, '25_40k': 32000, over_40k: 48000 };
const SEATS_NEEDED = { solo: 2, couple: 4, small_family: 5, large_family: 6, crew: 7 };
const CARGO_NEEDED = { none: 0, stroller: 400, dog: 450, sports: 500, tools: 600, luggage: 520 };
const ENERGY_PRICES = { petrol: 1.58, diesel: 1.48, lpg: 0.82, cng: 1.15, hybrid: 1.58, phev: 1.10, electric: 0.26 };

function buildRequirements(profile) {
  const household = profile.household || 'couple';
  const use = profile.primary_use || 'mixed';
  const km = ANNUAL_KM[profile.annual_km] ?? 11500;
  const parking = profile.parking || 'public';
  const cargoAnswers = (profile.cargo && profile.cargo.length) ? profile.cargo : ['none'];
  const terrain = profile.terrain || 'urban';
  const towing = profile.towing || 'no';
  const budget = Number(profile.budget || 25000);
  const priorities = profile.priorities || [];
  const style = profile.driving_style || 'normal';

  const seats = SEATS_NEEDED[household] ?? 5;
  let cargo = Math.max(0, ...cargoAnswers.map((c) => CARGO_NEEDED[c] || 0));
  if (cargoAnswers.includes('stroller') && cargoAnswers.includes('dog')) cargo += 120;
  if (['large_family', 'crew'].includes(household)) cargo = Math.max(cargo, 550);

  const fuelFit = { petrol: 0.6, diesel: 0.4, hybrid: 0.7, phev: 0.5, electric: 0.4, lpg: 0.5, cng: 0.45 };
  if (km >= 25000) { fuelFit.diesel = 1.0; fuelFit.hybrid = 0.75; fuelFit.petrol = 0.35; }
  else if (km <= 8000) { fuelFit.diesel = 0.15; fuelFit.petrol = 0.9; fuelFit.hybrid = 0.95; }
  if (use === 'city') {
    fuelFit.hybrid = 1.0;
    fuelFit.electric = Math.max(fuelFit.electric, 0.8);
    fuelFit.diesel = Math.min(fuelFit.diesel, 0.25);
  }
  if (use === 'highway') {
    fuelFit.diesel = Math.max(fuelFit.diesel, 0.95);
    fuelFit.electric = Math.min(fuelFit.electric, 0.55);
  }
  if (parking === 'garage_charger') { fuelFit.electric = 1.0; fuelFit.phev = 0.9; }
  else if (['tight_street', 'public'].includes(parking)) {
    fuelFit.electric = Math.min(fuelFit.electric, 0.3);
    fuelFit.phev = Math.min(fuelFit.phev, 0.4);
  }
  if (priorities.includes('eco')) {
    fuelFit.electric = Math.min(1, fuelFit.electric + 0.3);
    fuelFit.hybrid = Math.min(1, fuelFit.hybrid + 0.2);
    fuelFit.diesel = Math.max(0.1, fuelFit.diesel - 0.25);
  }

  let maxLength = 5200;
  if (parking === 'tight_street') maxLength = 4400;
  else if (parking === 'public') maxLength = 4800;

  let clearance = 0, awdNeed = 0;
  if (terrain === 'hills') awdNeed = 0.3;
  else if (terrain === 'snow') { awdNeed = 0.7; clearance = 160; }
  else if (terrain === 'gravel') { awdNeed = 0.8; clearance = 190; }
  else if (terrain === 'offroad') { awdNeed = 1.0; clearance = 220; }

  const towNeed = { no: 0, light: 900, heavy: 2000 }[towing];

  let powerTarget = 110;
  if (style === 'dynamic') powerTarget = 200;
  else if (style === 'calm') powerTarget = 95;
  if (priorities.includes('performance')) powerTarget = Math.max(powerTarget, 230);
  if (use === 'highway' || km >= 25000) powerTarget = Math.max(powerTarget, 140);
  if (seats >= 6 || cargo >= 550) powerTarget = Math.max(powerTarget, 130);

  const weights = {
    practicality: 1.0, powertrain: 1.0, running_costs: 0.8, reliability: 0.8,
    comfort: 0.5, performance: 0.4, eco: 0.4, safety: 0.6, tech: 0.4,
    terrain: terrain !== 'urban' ? 0.6 : 0.2, budget: 1.2,
  };
  for (const priority of priorities.slice(0, 3)) {
    weights[priority] = (weights[priority] ?? 0.5) + 1.3;
  }
  if (priorities.includes('space')) weights.practicality += 1.0;

  return {
    seats, cargo_l: cargo, annual_km: km, fuel_fit: fuelFit, max_length_mm: maxLength,
    clearance_mm: clearance, awd_need: awdNeed, tow_kg: towNeed, power_target: powerTarget,
    budget, weights, priorities, terrain, parking, use, style, cargo_answers: cargoAnswers,
  };
}

function estimateTco(l, annualKm, years = 3) {
  const pricePerUnit = ENERGY_PRICES[l.fuel] ?? 1.55;
  const energyYear = Math.trunc(annualKm / 100 * l.consumption * pricePerUnit);

  let baseService = 320 + l.price_eur * 0.0075;
  baseService *= l.fuel === 'phev' ? 1.35 : 1.0;
  baseService *= l.fuel === 'electric' ? 0.55 : 1.0;
  baseService *= Math.max(0.7, 1.5 - l.reliability * 0.18);
  const age = Math.max(0, 2026 - l.year);
  baseService *= 1 + Math.min(age, 15) * 0.045;
  const serviceYear = Math.trunc(baseService);

  const insuranceYear = Math.trunc(240 + l.price_eur * 0.011 + l.power_hp * 0.9);
  const taxYear = l.fuel !== 'electric' ? Math.trunc(Math.max(30, l.co2_g_km * 0.7)) : 0;
  const tyresYear = Math.trunc(90 + l.power_hp * 0.35);

  let residualRate = age <= 3 ? 0.13 : age <= 8 ? 0.09 : 0.06;
  residualRate -= (l.reliability - 4.0) * 0.01;
  let value = l.price_eur, depreciation = 0;
  for (let i = 0; i < years; i++) {
    const loss = value * Math.max(residualRate, 0.03);
    depreciation += loss;
    value -= loss;
  }

  const annual = energyYear + serviceYear + insuranceYear + taxYear + tyresYear;
  return {
    energy_year: energyYear, service_year: serviceYear, insurance_year: insuranceYear,
    tax_year: taxYear, tyres_year: tyresYear, running_year: annual,
    depreciation_total: Math.trunc(depreciation),
    total_3y: Math.trunc(annual * years + depreciation),
    cost_per_km: Math.round((annual * years + depreciation) / Math.max(annualKm * years, 1) * 100) / 100,
  };
}

const FUEL_SHORT = {
  diesel: 'Dizel', petrol: 'Benzin', hybrid: 'Hibrid', phev: 'Plug-in hibrid',
  electric: 'Električni', lpg: 'LPG', cng: 'CNG',
};

function scoreListing(l, req, tcoPool) {
  const reasons = [];
  const parts = {};
  const weights = req.weights;
  let gate = 1.0;
  const push = (text, impact, kind) => reasons.push({ text, impact: Math.round(impact * 100) / 100, kind });

  // budget
  const budget = req.budget, price = l.price_eur;
  let budgetScore;
  if (price <= budget * 0.75) {
    budgetScore = 1.0;
    push(`Znatno ispod budžeta (${fmtThousands(price)} € od ${fmtThousands(budget)} €)`, 1.0, 'pro');
  } else if (price <= budget) {
    budgetScore = 0.85 + 0.15 * (budget - price) / Math.max(budget * 0.25, 1);
    push(`Unutar budžeta (${fmtThousands(price)} €)`, 0.6, 'pro');
  } else if (price <= budget * 1.12) {
    budgetScore = 0.4;
    push(`Malo iznad budžeta (+${fmtThousands(price - budget)} €)`, -0.5, 'con');
  } else {
    budgetScore = 0.0;
    push(`Iznad budžeta za ${fmtThousands(price - budget)} €`, -1.0, 'con');
  }
  parts.budget = budgetScore;

  // practicality
  const seatsNeeded = req.seats;
  let seatScore;
  if (l.seats >= seatsNeeded) {
    seatScore = l.seats >= seatsNeeded + 2 ? 0.9 : 1.0;
  } else {
    const deficit = seatsNeeded - l.seats;
    seatScore = Math.max(0, 1 - deficit * 0.45);
    gate *= 0.55 ** deficit;
    push(`Samo ${l.seats} sjedala, a trebaš ${seatsNeeded}`, -1.0, 'con');
  }

  const cargoNeeded = req.cargo_l;
  let cargoScore;
  if (cargoNeeded) {
    const ratio = l.cargo_l / cargoNeeded;
    cargoScore = Math.min(1, ratio / 1.2);
    if (ratio >= 1.3) {
      const labels = { stroller: 'kolica', dog: 'psa', sports: 'opremu', tools: 'alat', luggage: 'prtljagu' };
      const what = req.cargo_answers.filter((c) => labels[c]).map((c) => labels[c]).join(', ') || 'teret';
      push(`Prtljažnik od ${l.cargo_l} l bez problema prima ${what}`, 0.7, 'pro');
    } else if (ratio < 0.85) {
      push(`Prtljažnik ${l.cargo_l} l je tijesan za ono što prevoziš`, -0.7, 'con');
    }
  } else {
    cargoScore = Math.min(1, 0.5 + l.cargo_l / 900);
  }

  let sizeScore;
  if (l.length_mm <= req.max_length_mm) {
    sizeScore = 1.0;
    if (req.parking === 'tight_street' && l.length_mm <= 4200) {
      push(`Dužina ${(l.length_mm / 1000).toFixed(2)} m — lako za parkiranje u uskoj ulici`, 0.6, 'pro');
    }
  } else {
    sizeScore = Math.max(0, 1 - (l.length_mm - req.max_length_mm) / 700);
    push(`Dug ${(l.length_mm / 1000).toFixed(2)} m — naporan za tvoje parkirno mjesto`, -0.6, 'con');
  }

  parts.practicality = seatScore * 0.42 + cargoScore * 0.36 + sizeScore * 0.22;

  // powertrain
  const fuelScore = req.fuel_fit[l.fuel] ?? 0.5;
  parts.powertrain = fuelScore;
  const label = FUEL_SHORT[l.fuel] || l.fuel;
  const km = req.annual_km;
  if (fuelScore >= 0.9) {
    const why = {
      diesel: `isplati se pri ${fmtThousands(km)} km godišnje`,
      hybrid: 'idealan za tvoj tip vožnje',
      electric: 'imaš gdje puniti, a vozni profil odgovara',
      petrol: 'najmanje briga uz male kilometraže',
    }[l.fuel] || 'odgovara tvom profilu';
    push(`${label} — ${why}`, 0.9, 'pro');
  } else if (fuelScore <= 0.3) {
    const why = {
      diesel: `kod ${fmtThousands(km)} km godišnje i kratkih vožnji DPF filter radi probleme`,
      electric: 'bez punjača kod kuće punjenje postaje svakodnevna gnjavaža',
      phev: 'bez punjača se vozi kao teži benzinac i gubi smisao',
      petrol: `pri ${fmtThousands(km)} km godišnje gorivo postaje glavni trošak`,
    }[l.fuel] || 'ne odgovara tvom profilu';
    push(`${label} — ${why}`, -0.8, 'con');
  }

  // terrain
  const awdNeed = req.awd_need;
  const isAwd = l.drive === 'awd';
  let terrainScore = 1.0;
  if (awdNeed > 0) {
    if (isAwd) {
      const terrainLabel = { snow: 'zimske uvjete', gravel: 'makadam', offroad: 'off-road', hills: 'brdovit teren' };
      push(`4x4 pogon — ono što ti treba za ${terrainLabel[req.terrain] || 'tvoj teren'}`, 0.9 * awdNeed, 'pro');
    } else {
      terrainScore = 1 - awdNeed * 0.75;
      if (awdNeed >= 1.0) gate *= 0.55;
      if (awdNeed >= 0.7) push('Nema 4x4 pogona, a voziš po zahtjevnom terenu', -0.8, 'con');
    }
  }
  if (req.clearance_mm) {
    if (l.clearance_mm >= req.clearance_mm) terrainScore = Math.min(1, terrainScore + 0.1);
    else {
      terrainScore *= 0.7;
      push(`Klirens ${l.clearance_mm} mm je nizak za tvoj teren`, -0.5, 'con');
    }
  }
  parts.terrain = Math.max(0, terrainScore);

  // towing
  const towNeed = req.tow_kg;
  if (towNeed) {
    if (l.tow_kg >= towNeed) {
      parts.practicality = Math.min(1, parts.practicality + 0.05);
      push(`Vuče do ${l.tow_kg} kg — dovoljno za tvoju prikolicu`, 0.7, 'pro');
    } else {
      parts.practicality *= 0.65;
      gate *= (l.tow_kg / towNeed) < 0.6 ? 0.3 : 0.6;
      const note = l.tow_kg === 0 ? 'ne smije vući prikolicu' : `vuče samo ${l.tow_kg} kg`;
      push(`Nedovoljna vučna masa — ${note} (trebaš ${towNeed} kg)`, -1.0, 'con');
    }
  }

  // running costs
  const tco = estimateTco(l, req.annual_km);
  let costScore;
  if (tcoPool) {
    const [lo, hi] = tcoPool;
    costScore = 1 - (tco.running_year - lo) / Math.max(hi - lo, 1);
  } else {
    costScore = Math.max(0, 1 - (tco.running_year - 1200) / 4500);
  }
  parts.running_costs = Math.max(0, Math.min(1, costScore));
  if (req.priorities.includes('running_costs')) {
    if (costScore >= 0.7) push(`Trošak držanja oko ${fmtThousands(tco.running_year)} €/god — među povoljnijima`, 0.8, 'pro');
    else if (costScore <= 0.3) push(`Skup za držanje: ~${fmtThousands(tco.running_year)} €/god`, -0.8, 'con');
  }

  // reliability / comfort / tech / safety
  parts.reliability = Math.max(0, Math.min(1, (l.reliability - 2.5) / 2.3));
  if (l.reliability >= 4.5 && req.priorities.includes('reliability')) {
    push(`${l.make} ovog tipa slovi kao vrlo pouzdan`, 0.8, 'pro');
  } else if (l.reliability <= 3.2) {
    push('Model ima prosječno slabiju reputaciju po pouzdanosti', -0.5, 'con');
  }

  const equip = new Set(l.equipment);
  const inter = (set) => set.filter((e) => equip.has(e)).length;
  const comfortBits = ['Automatska klima', 'Grijana sjedala', 'Kožna sjedala', 'Panorama krov',
    'Adaptivni tempomat', 'Električna vrata prtljažnika', 'Bežično punjenje'];
  const techBits = ['Navigacija', 'Apple CarPlay', 'Android Auto', 'Head-up display',
    'Digitalni kokpit', 'Kamera 360°', 'Matrix LED'];
  const safetyBits = ['Sustav održavanja trake', 'Asistent za mrtvi kut', 'Parkirni senzori',
    'Kamera unatrag', 'Adaptivni tempomat', 'Isofix', 'Matrix LED', 'LED svjetla'];

  parts.comfort = Math.min(1, inter(comfortBits) / 5 * 0.7 + (l.transmission === 'automatic' ? 0.3 : 0));
  parts.tech = Math.min(1, inter(techBits) / 5);
  parts.safety = Math.min(1, inter(safetyBits) / 6 * 0.75 + (2026 - l.year <= 5 ? 0.25 : 0));

  if (l.transmission === 'automatic' && ['city', 'commute'].includes(req.use)) {
    push('Automatik — velika razlika u gradskim kolonama', 0.5, 'pro');
  }
  if (equip.has('Isofix') && req.seats >= 5 && req.cargo_answers.includes('stroller')) {
    push('Ima Isofix za dječje sjedalice', 0.5, 'pro');
  }

  const ratio = l.power_hp / req.power_target;
  parts.performance = ratio < 1.15 ? Math.min(1, ratio / 1.15) : Math.max(0.55, 1 - (ratio - 1.15) * 0.25);
  if (ratio < 0.7) push(`${l.power_hp} KS je slabo za tvoj način vožnje`, -0.6, 'con');
  else if (req.priorities.includes('performance') && ratio >= 1.0) {
    push(`${l.power_hp} KS — ima snage koliko tražiš`, 0.7, 'pro');
  }

  parts.eco = l.fuel === 'electric' ? 1.0 : Math.max(0, Math.min(1, 1 - (l.co2_g_km - 80) / 180));
  if (req.priorities.includes('eco') && ['electric', 'phev', 'hybrid'].includes(l.fuel)) {
    push(`${FUEL_SHORT[l.fuel]} — najniža emisija u tvom izboru`, 0.7, 'pro');
  }

  // condition nudges
  let nudge = 0;
  if (l.accident_free) nudge += 0.02;
  else { nudge -= 0.05; push('Prijavljena šteta u povijesti vozila', -0.4, 'con'); }
  if (l.service_history) nudge += 0.03;
  else { nudge -= 0.04; push('Nema servisne knjige', -0.4, 'con'); }
  if (l.owners === 1 && l.condition === 'used') { nudge += 0.02; push('Prvi vlasnik', 0.3, 'pro'); }
  if (l.warranty_months) { nudge += 0.02; push(`Jamstvo još ${l.warranty_months} mj.`, 0.4, 'pro'); }
  const expectedKm = Math.max(2026 - l.year, 1) * 15000;
  if (l.mileage_km > expectedKm * 1.4) {
    nudge -= 0.04;
    push(`Visoka kilometraža za godište (${fmtThousands(l.mileage_km)} km)`, -0.5, 'con');
  } else if (l.mileage_km < expectedKm * 0.6 && l.condition === 'used') {
    nudge += 0.03;
    push(`Niska kilometraža za godište (${fmtThousands(l.mileage_km)} km)`, 0.5, 'pro');
  }

  const keys = Object.keys(parts);
  const totalWeight = keys.reduce((sum, k) => sum + (weights[k] ?? 0.5), 0);
  const weighted = keys.reduce((sum, k) => sum + parts[k] * (weights[k] ?? 0.5), 0);
  let score = (weighted / Math.max(totalWeight, 0.001) + nudge) * gate;
  score = Math.max(0, Math.min(1, score));

  reasons.sort((a, b) => Math.abs(b.impact) - Math.abs(a.impact));
  const breakdown = {};
  for (const k of keys.sort()) breakdown[k] = Math.round(parts[k] * 100);

  return {
    listing_id: l.id, score: Math.round(score * 100), breakdown,
    reasons: reasons.slice(0, 7),
    pros: reasons.filter((r) => r.kind === 'pro').slice(0, 4),
    cons: reasons.filter((r) => r.kind === 'con').slice(0, 4),
    tco,
  };
}

function summarise(req) {
  const bits = [`najmanje ${req.seats} sjedala`];
  if (req.cargo_l) bits.push(`najmanje ${req.cargo_l} l prtljažnika`);
  const labels = { diesel: 'dizel', petrol: 'benzin', hybrid: 'hibrid', phev: 'plug-in hibrid',
    electric: 'električni', lpg: 'LPG', cng: 'CNG' };
  const preferred = Object.entries(req.fuel_fit).sort((a, b) => b[1] - a[1])
    .filter(([, v]) => v >= 0.9).map(([f]) => f);
  if (preferred.length) bits.push('pogon: ' + preferred.slice(0, 2).map((f) => labels[f] || f).join(' ili '));
  if (req.awd_need >= 0.7) bits.push('4x4');
  if (req.tow_kg) bits.push(`vuča do ${req.tow_kg} kg`);
  if (req.max_length_mm <= 4400) bits.push('kompaktne dimenzije');
  bits.push(`budžet do ${fmtThousands(req.budget)} €`);
  return 'Tražimo: ' + bits.join(', ') + '.';
}

function recommend(listings, profile, limit = 12) {
  const req = buildRequirements(profile);
  let candidates = listings.filter((l) => l.price_eur <= req.budget * 1.25);
  if (!candidates.length) candidates = listings;

  const running = candidates.map((l) => estimateTco(l, req.annual_km).running_year);
  const tcoPool = running.length ? [Math.min(...running), Math.max(...running)] : null;

  const scored = candidates.map((l) => scoreListing(l, req, tcoPool));
  const byId = new Map(listings.map((l) => [l.id, l]));
  scored.sort((a, b) => b.score - a.score);

  const top = [];
  const seen = new Map();
  for (const entry of scored) {
    const listing = byId.get(entry.listing_id);
    const key = `${listing.make}|${listing.model}`;
    if ((seen.get(key) || 0) >= 2) continue;
    seen.set(key, (seen.get(key) || 0) + 1);
    top.push({ ...entry, listing });
    if (top.length >= limit) break;
  }

  return {
    profile,
    requirements: {
      seats: req.seats, cargo_l: req.cargo_l, annual_km: req.annual_km,
      max_length_mm: req.max_length_mm, clearance_mm: req.clearance_mm, tow_kg: req.tow_kg,
      power_target: req.power_target, budget: req.budget,
      awd_need: Math.round(req.awd_need * 100) / 100,
      preferred_fuels: Object.entries(req.fuel_fit).sort((a, b) => b[1] - a[1])
        .filter(([, v]) => v >= 0.7).map(([f]) => f),
      avoid_fuels: Object.entries(req.fuel_fit).filter(([, v]) => v <= 0.3).map(([f]) => f),
    },
    summary: summarise(req),
    matches: top,
    considered: candidates.length,
  };
}

// ================================================================= detail helpers
function detail(listings, id, annualKm = 15000) {
  const listing = listings.find((l) => l.id === id);
  if (!listing) return null;

  const similar = listings
    .filter((l) => l.id !== id && l.body_type === listing.body_type &&
      Math.abs(l.price_eur - listing.price_eur) < listing.price_eur * 0.35)
    .sort((a, b) => Math.abs(a.price_eur - listing.price_eur) - Math.abs(b.price_eur - listing.price_eur));

  const peers = listings
    .filter((l) => l.make === listing.make && l.model === listing.model && Math.abs(l.year - listing.year) <= 2)
    .map((l) => l.price_eur).sort((a, b) => a - b);

  let priceCheck = null;
  if (peers.length >= 4) {
    const median = peers[Math.floor(peers.length / 2)];
    const delta = (listing.price_eur - median) / median;
    priceCheck = {
      median, sample: peers.length, delta_pct: Math.round(delta * 100),
      label: delta < -0.08 ? 'povoljno' : delta > 0.08 ? 'skupo' : 'u rangu tržišta',
    };
  }

  return { listing, tco: estimateTco(listing, annualKm), price_check: priceCheck, similar: similar.slice(0, 6) };
}

// ================================================================= public surface
function init(data) {
  CATALOG = data.catalog;
  MAKES = [...new Set(CATALOG.map((e) => e.make))].sort();
  CITY_INDEX = {};
  for (const city of data.cities) CITY_INDEX[norm(city.name)] = city;
}

return {
  init, search, parseQuery, suggest, recommend, detail, estimateTco, buildRequirements,
  scoreListing, relaxations, matches, imageFor, renderSvg, norm, fmtThousands,
  WIZARD, FUEL_LABELS, BODY_LABELS, ENERGY_PRICES,
  get catalog() { return CATALOG; },
  get makes() { return MAKES; },
  get cities() { return CITY_INDEX; },
};
})();

if (typeof module !== 'undefined' && module.exports) module.exports = Engine;
