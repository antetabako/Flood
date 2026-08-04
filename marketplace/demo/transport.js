/* In-browser stand-in for the FastAPI backend.
 *
 * The demo page ships the same static/app.js the real app serves; only the transport
 * changes. This routes the handful of endpoints app.js calls to the local Engine, so the
 * UI cannot tell the difference and the two never drift apart.
 */

(() => {
  const LISTINGS = window.DEMO_DATA.listings;

  Engine.init(window.DEMO_DATA);

  // The API serves images from an endpoint; here they are rendered inline.
  for (const listing of LISTINGS) listing.images = [Engine.imageFor(listing)];

  const MULTI = ['make', 'model', 'body_type', 'fuel', 'equipment'];
  const NUMERIC = ['price_min', 'price_max', 'year_min', 'year_max', 'mileage_max',
    'power_min', 'seats_min', 'radius_km', 'limit', 'offset'];

  function parseParams(queryString) {
    const params = new URLSearchParams(queryString);
    const out = {};
    for (const [key, value] of params) {
      if (MULTI.includes(key)) (out[key] = out[key] || []).push(value);
      else out[key] = NUMERIC.includes(key) ? Number(value) : value;
    }
    return out;
  }

  function meta() {
    const prices = LISTINGS.map((l) => l.price_eur).sort((a, b) => a - b);
    const years = LISTINGS.map((l) => l.year).sort((a, b) => a - b);
    const makes = [...new Set(LISTINGS.map((l) => l.make))].sort();
    return {
      dataset: window.DEMO_DATA.dataset,
      counts: {
        listings: LISTINGS.length,
        makes: makes.length,
        models: new Set(LISTINGS.map((l) => l.model)).size,
        dealers: new Set(LISTINGS.filter((l) => l.seller.type === 'dealer').map((l) => l.seller.name)).size,
      },
      makes,
      body_types: Object.entries(Engine.BODY_LABELS).map(([value, label]) => ({ value, label })),
      fuels: Object.entries(Engine.FUEL_LABELS).map(([value, label]) => ({ value, label })),
      cities: Object.values(Engine.cities),
      ranges: {
        price: [prices[0], prices[prices.length - 1]],
        year: [years[0], years[years.length - 1]],
        mileage: [0, Math.max(...LISTINGS.map((l) => l.mileage_km))],
      },
      energy_prices: Engine.ENERGY_PRICES,
    };
  }

  const routes = [
    [/^\/api\/meta$/, () => meta()],

    [/^\/api\/wizard$/, () => ({ steps: Engine.WIZARD })],

    [/^\/api\/suggest$/, (_m, params) =>
      ({ suggestions: Engine.suggest(LISTINGS, params.q || '', params.limit || 8) })],

    [/^\/api\/listings$/, (_m, params) => {
      const { q = '', sort = 'relevance', limit = 24, offset = 0, ...filters } = params;
      return Engine.search(LISTINGS, q, filters, sort, limit, offset);
    }],

    [/^\/api\/listings\/([^/]+)$/, (match, params) => {
      const found = Engine.detail(LISTINGS, match[1], params.annual_km || 15000);
      if (!found) throw new Error(`Oglas ${match[1]} ne postoji`);
      return found;
    }],
  ];

  const postRoutes = [
    [/^\/api\/wizard\/recommend$/, (_m, body) => {
      const { limit = 12, ...profile } = body;
      return Engine.recommend(LISTINGS, profile, limit);
    }],

    [/^\/api\/compare$/, (_m, body) => {
      const byId = new Map(LISTINGS.map((l) => [l.id, l]));
      const picked = body.ids.map((id) => byId.get(id)).filter(Boolean);
      const tco = {};
      for (const l of picked) tco[l.id] = Engine.estimateTco(l, body.annual_km || 15000);
      return { listings: picked, tco, annual_km: body.annual_km || 15000 };
    }],
  ];

  window.MARKETPLACE_TRANSPORT = async (path, options) => {
    const [pathname, queryString = ''] = path.split('?');
    const table = options?.method === 'POST' ? postRoutes : routes;
    const payload = options?.method === 'POST'
      ? JSON.parse(options.body)
      : parseParams(queryString);

    for (const [pattern, handler] of table) {
      const match = pathname.match(pattern);
      if (match) return handler(match, payload);
    }
    throw new Error(`Nepoznata ruta: ${path}`);
  };
})();
