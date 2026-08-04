/* AutoMatch frontend.
 *
 * Two ideas drive the whole UI:
 *   1. One search box. You type how you talk; the backend parses it into real filters
 *      and hands back "chips" describing what it understood. The chips are editable, so
 *      the conversational layer never becomes a black box.
 *   2. The wizard asks about your life, not about cars, and every recommendation shows
 *      the reasons behind its score.
 */

const state = {
  q: '',
  filters: {},        // explicit filters (rail + materialised chips); override parsed text
  sort: 'relevance',
  offset: 0,
  limit: 24,
  results: [],
  total: 0,
  meta: null,
  saved: new Set(JSON.parse(localStorage.getItem('automatch:saved') || '[]')),
  compare: [],
  wizard: null,
};

const $ = (sel) => document.querySelector(sel);
const el = (tag, cls, html) => {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (html !== undefined) node.innerHTML = html;
  return node;
};

const eur = (n) => new Intl.NumberFormat('hr-HR', { maximumFractionDigits: 0 }).format(n) + ' €';
const num = (n) => new Intl.NumberFormat('hr-HR', { maximumFractionDigits: 0 }).format(n);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const FUEL = {};
const BODY = {};
const TRANSMISSION = { automatic: 'Automatik', manual: 'Ručni' };
const DRIVE = { fwd: 'Prednji', rwd: 'Stražnji', awd: '4x4' };

// ---------------------------------------------------------------- data access
/* Every server call goes through one transport, so the same UI can run against the
 * FastAPI backend or against the in-browser engine the offline demo ships with.
 * A demo page installs window.MARKETPLACE_TRANSPORT before this file loads. */
async function httpTransport(path, options) {
  const res = await fetch(path, options);
  if (!res.ok) {
    const detail = await res.json().catch(() => ({}));
    throw new Error(detail.detail || `HTTP ${res.status}`);
  }
  return res.json();
}

const api = (path, options) => (window.MARKETPLACE_TRANSPORT || httpTransport)(path, options);

function queryString() {
  const p = new URLSearchParams();
  if (state.q) p.set('q', state.q);
  p.set('sort', state.sort);
  p.set('limit', state.limit);
  p.set('offset', state.offset);
  for (const [key, value] of Object.entries(state.filters)) {
    if (value === null || value === undefined || value === '' ) continue;
    if (Array.isArray(value)) value.forEach((v) => p.append(key, v));
    else p.set(key, value);
  }
  return p.toString();
}

let searchToken = 0;
async function runSearch(append = false) {
  const token = ++searchToken;
  if (!append) {
    state.offset = 0;
    $('#grid').innerHTML = Array.from({ length: 6 }, () => '<div class="skeleton"></div>').join('');
  }
  const data = await api('/api/listings?' + queryString());
  if (token !== searchToken) return;   // a newer keystroke already won

  state.total = data.total;
  state.results = append ? state.results.concat(data.results) : data.results;
  renderUnderstood(data.understood);
  renderNotice(data);
  renderResults(data);
  renderRail(data.facets);
  syncUrl();
}

// ---------------------------------------------------------------- chips
function renderUnderstood(understood) {
  const box = $('#understood');
  box.innerHTML = '';
  const chips = understood?.chips || [];
  const soft = understood?.soft || [];
  const keywords = understood?.keywords || [];
  const explicit = Object.entries(state.filters).filter(([, v]) =>
    v !== null && v !== undefined && v !== '' && !(Array.isArray(v) && !v.length));

  if (!chips.length && !soft.length && !keywords.length && !explicit.length) return;

  box.appendChild(el('span', 'understood-label', 'Razumjeli smo:'));

  // Chips parsed out of the free text.
  chips.forEach((chip) => {
    const node = el('span', 'chip', esc(chip.label));
    const btn = el('button', null, '×');
    btn.title = 'Ukloni ovaj filter';
    btn.onclick = () => removeParsedChip(chip, understood);
    node.appendChild(btn);
    box.appendChild(node);
  });

  // Filters set explicitly in the rail (or materialised from a removed chip).
  explicit.forEach(([key, value]) => {
    const values = Array.isArray(value) ? value : [value];
    values.forEach((v) => {
      const node = el('span', 'chip', esc(filterLabel(key, v)));
      const btn = el('button', null, '×');
      btn.onclick = () => { removeFilter(key, v); runSearch(); };
      node.appendChild(btn);
      box.appendChild(node);
    });
  });

  soft.forEach((tag) => {
    const labels = {
      cheap: 'povoljno', low_km: 'malo km', recent: 'novije', economical: 'ekonomično',
      family: 'obiteljsko', fast: 'brzo', reliable: 'pouzdano', loaded: 'bogata oprema',
      city: 'gradsko',
    };
    box.appendChild(el('span', 'chip soft', '≈ ' + (labels[tag] || tag)));
  });

  keywords.forEach((kw) => box.appendChild(el('span', 'chip keyword', esc(kw))));

  const reset = el('button', 'btn btn-ghost btn-sm', 'Poništi sve');
  reset.onclick = () => { state.q = ''; state.filters = {}; $('#q').value = ''; onQueryChanged(); runSearch(); };
  box.appendChild(reset);
}

function filterLabel(key, value) {
  const labels = {
    make: (v) => v, model: (v) => v,
    body_type: (v) => BODY[v] || v,
    fuel: (v) => FUEL[v] || v,
    transmission: (v) => TRANSMISSION[v] || v,
    drive: (v) => DRIVE[v] || v,
    condition: (v) => (v === 'new' ? 'Novo' : 'Rabljeno'),
    seller_type: (v) => (v === 'dealer' ? 'Diler' : 'Privatni'),
    price_min: (v) => `od ${eur(v)}`, price_max: (v) => `do ${eur(v)}`,
    year_min: (v) => `od ${v}.`, year_max: (v) => `do ${v}.`,
    mileage_max: (v) => `do ${num(v)} km`,
    power_min: (v) => `od ${v} KS`,
    seats_min: (v) => `${v}+ sjedala`,
    near: (v) => `blizu: ${v}`,
    radius_km: (v) => `radijus ${v} km`,
    equipment: (v) => v,
  };
  return (labels[key] || ((v) => `${key}: ${v}`))(value);
}

/* Removing a parsed chip is the fiddly bit: the filter came from free text, so we
 * cannot just delete it -- the next search would parse it straight back out. Instead we
 * promote everything the parser found into explicit filters, drop the one the user
 * rejected, and reduce the search box to the words that were never understood. */
function removeParsedChip(chip, understood) {
  const filters = { ...(understood.filters || {}) };
  delete filters.radius_km;
  for (const [key, value] of Object.entries(filters)) {
    if (Array.isArray(value)) {
      state.filters[key] = [...new Set([...(state.filters[key] || []), ...value])];
    } else if (state.filters[key] === undefined) {
      state.filters[key] = value;
    }
  }
  if (understood.filters?.near && understood.filters?.radius_km) {
    state.filters.radius_km = understood.filters.radius_km;
  }
  removeFilter(chip.key, coerce(chip.key, chip.value));

  state.q = (understood.keywords || []).join(' ');
  $('#q').value = state.q;
  onQueryChanged();
  runSearch();
}

function coerce(key, value) {
  const numeric = ['price_min', 'price_max', 'year_min', 'year_max', 'mileage_max',
    'power_min', 'seats_min', 'radius_km'];
  return numeric.includes(key) ? Number(value) : value;
}

function removeFilter(key, value) {
  if (Array.isArray(state.filters[key])) {
    state.filters[key] = state.filters[key].filter((v) => String(v) !== String(value));
    if (!state.filters[key].length) delete state.filters[key];
  } else {
    delete state.filters[key];
    if (key === 'near') delete state.filters.radius_km;
  }
}

function toggleFilter(key, value, multi = true) {
  if (multi) {
    const list = state.filters[key] || [];
    state.filters[key] = list.includes(value) ? list.filter((v) => v !== value) : [...list, value];
    if (!state.filters[key].length) delete state.filters[key];
  } else {
    if (state.filters[key] === value) delete state.filters[key];
    else state.filters[key] = value;
  }
  runSearch();
}

// ---------------------------------------------------------------- results
function renderNotice(data) {
  const box = $('#notice');
  box.innerHTML = '';
  if (data.fallback) {
    box.appendChild(el('div', 'fallback-note',
      `⚠︎ Nema rezultata za sve uvjete — prikazujemo ${data.fallback.total} oglasa uz zanemareno: <strong>${esc(data.fallback.label)}</strong>`));
  }
}

function renderResults(data) {
  const grid = $('#grid');
  grid.innerHTML = '';

  const items = data.total ? state.results : (data.fallback?.results || []);

  if (!items.length) {
    grid.innerHTML = '';
    const empty = el('div', 'empty');
    empty.innerHTML = `<h3>Nema oglasa za ovu pretragu</h3>
      <p>Pokušaj s manje uvjeta ili promijeni budžet.</p>`;
    if (data.relaxations?.length) {
      const list = el('div', 'relax-list');
      data.relaxations.forEach((option) => {
        const btn = el('button', 'relax',
          `<span>Zanemari <strong>${esc(option.label)}</strong></span><span class="n">${option.total} oglasa</span>`);
        btn.onclick = () => {
          const dropped = Array.isArray(option.drop) ? option.drop : [option.drop];
          const understood = data.understood;
          for (const [key, value] of Object.entries(understood.filters || {})) {
            if (state.filters[key] === undefined) state.filters[key] = value;
          }
          dropped.forEach((key) => removeFilter(key, state.filters[key]));
          state.q = (understood.keywords || []).join(' ');
          $('#q').value = state.q;
          onQueryChanged();
          runSearch();
        };
        list.appendChild(btn);
      });
      empty.appendChild(list);
    }
    grid.appendChild(empty);
    $('#count').textContent = '0 oglasa';
    $('#more').style.display = 'none';
    return;
  }

  const total = data.total || data.fallback?.total || 0;
  $('#count').innerHTML = `${num(total)} oglasa <small>· prikazano ${items.length}</small>`;
  items.forEach((listing) => grid.appendChild(card(listing)));
  $('#more').style.display = items.length < total ? 'inline-flex' : 'none';
}

function card(listing) {
  const node = el('div', 'card');
  const badges = [];
  if (listing.condition === 'new') badges.push('<span class="badge good">NOVO</span>');
  if (listing.vat_deductible) badges.push('<span class="badge">PDV</span>');
  if (listing.warranty_months) badges.push(`<span class="badge brand">JAMSTVO ${listing.warranty_months} MJ</span>`);
  if (!listing.accident_free) badges.push('<span class="badge warn">ŠTETA</span>');

  const saved = state.saved.has(listing.id);
  node.innerHTML = `
    <div class="card-media">
      <img loading="lazy" src="${listing.images[0]}" alt="${esc(listing.title)}">
      <div class="card-badges">${badges.join('')}</div>
      <button class="save ${saved ? 'on' : ''}" title="Spremi">♥</button>
      <span class="card-photos">▣ ${listing.image_count}</span>
    </div>
    <div class="card-body">
      <div class="card-price">${eur(listing.price_eur)}
        ${listing.price_negotiable ? '<span class="vat">dogovor</span>' : ''}</div>
      <div class="card-title">${esc(listing.title)}</div>
      <div class="card-specs">
        <span>${listing.first_registration.replace('-', '/')}</span>
        <span>${num(listing.mileage_km)} km</span>
        <span>${FUEL[listing.fuel] || listing.fuel}</span>
        <span>${listing.power_hp} KS</span>
        <span>${TRANSMISSION[listing.transmission]}</span>
      </div>
      <div class="card-foot">
        <span class="dealer">${listing.seller.type === 'dealer' ? '▣' : '👤'} ${esc(listing.seller.name)}</span>
        <span>· ${esc(listing.seller.city)}</span>
        ${listing.distance_km !== undefined ? `<span>· ${listing.distance_km} km</span>` : ''}
      </div>
    </div>`;

  node.querySelector('.save').onclick = (event) => {
    event.stopPropagation();
    toggleSave(listing.id, event.currentTarget);
  };
  node.onclick = () => openDetail(listing.id);
  node.oncontextmenu = (event) => { event.preventDefault(); addToCompare(listing); };
  return node;
}

function toggleSave(id, button) {
  if (state.saved.has(id)) state.saved.delete(id);
  else state.saved.add(id);
  button.classList.toggle('on', state.saved.has(id));
  localStorage.setItem('automatch:saved', JSON.stringify([...state.saved]));
}

// ---------------------------------------------------------------- filter rail
function renderRail(facets) {
  const rail = $('#rail');
  const meta = state.meta;
  if (!meta) return;
  const open = rail.dataset.scroll ? Number(rail.dataset.scroll) : 0;
  rail.innerHTML = '';

  rail.appendChild(group('Cijena (€)', rangeInputs('price_min', 'price_max', 'od', 'do')));
  rail.appendChild(group('Godište', rangeInputs('year_min', 'year_max', 'od', 'do')));
  rail.appendChild(group('Kilometraža', rangeInputs(null, 'mileage_max', null, 'najviše')));

  if (facets?.make) {
    rail.appendChild(group('Marka', checkList('make', Object.entries(facets.make).slice(0, 12))));
  }
  if (facets?.body_type) {
    rail.appendChild(group('Karoserija', checkList('body_type',
      Object.entries(facets.body_type).map(([k, v]) => [k, v]), (k) => BODY[k] || k)));
  }
  if (facets?.fuel) {
    rail.appendChild(group('Gorivo', checkList('fuel',
      Object.entries(facets.fuel), (k) => FUEL[k] || k)));
  }

  rail.appendChild(group('Mjenjač', radioList('transmission', [
    ['automatic', 'Automatik'], ['manual', 'Ručni']])));
  rail.appendChild(group('Pogon', radioList('drive', [
    ['awd', '4x4'], ['fwd', 'Prednji'], ['rwd', 'Stražnji']])));
  rail.appendChild(group('Prodavač', radioList('seller_type', [
    ['dealer', 'Diler'], ['private', 'Privatni']])));

  const location = el('div');
  const select = el('select', 'control');
  select.innerHTML = '<option value="">Bilo gdje</option>' +
    meta.cities.map((c) => `<option value="${esc(c.name)}">${esc(c.name)} (${c.country})</option>`).join('');
  select.value = state.filters.near || '';
  select.onchange = () => {
    if (select.value) { state.filters.near = select.value; state.filters.radius_km ||= 100; }
    else { delete state.filters.near; delete state.filters.radius_km; }
    runSearch();
  };
  location.appendChild(select);
  if (state.filters.near) {
    const radius = el('div', 'range-row');
    radius.style.marginTop = '8px';
    const input = el('input');
    input.type = 'number'; input.value = state.filters.radius_km || 100; input.min = 10; input.step = 10;
    input.onchange = () => { state.filters.radius_km = Number(input.value) || 100; runSearch(); };
    radius.appendChild(el('span', null, 'radijus'));
    radius.appendChild(input);
    radius.appendChild(el('span', null, 'km'));
    location.appendChild(radius);
  }
  rail.appendChild(group('Lokacija', location));

  rail.scrollTop = open;
  rail.onscroll = () => { rail.dataset.scroll = rail.scrollTop; };
}

function group(title, content) {
  const box = el('div', 'rail-group');
  box.appendChild(el('h3', null, esc(title)));
  box.appendChild(content);
  return box;
}

function rangeInputs(minKey, maxKey, minLabel, maxLabel) {
  const row = el('div', 'range-row');
  const make = (key, placeholder) => {
    const input = el('input');
    input.type = 'number';
    input.placeholder = placeholder;
    input.value = state.filters[key] ?? '';
    input.onchange = () => {
      const value = Number(input.value);
      if (input.value === '' || Number.isNaN(value)) delete state.filters[key];
      else state.filters[key] = value;
      runSearch();
    };
    return input;
  };
  if (minKey) { row.appendChild(make(minKey, minLabel)); row.appendChild(el('span', null, '–')); }
  row.appendChild(make(maxKey, maxLabel));
  return row;
}

function checkList(key, entries, labelFn = (k) => k) {
  const box = el('div');
  entries.forEach(([value, count]) => {
    const active = (state.filters[key] || []).includes(value);
    const label = el('label', 'facet');
    label.innerHTML = `<input type="checkbox" ${active ? 'checked' : ''}>
      <span class="name">${esc(labelFn(value))}</span><span class="count">${count}</span>`;
    label.querySelector('input').onchange = () => toggleFilter(key, value, true);
    box.appendChild(label);
  });
  return box;
}

function radioList(key, entries) {
  const box = el('div');
  entries.forEach(([value, label]) => {
    const active = state.filters[key] === value;
    const node = el('label', 'facet');
    node.innerHTML = `<input type="checkbox" ${active ? 'checked' : ''}><span class="name">${esc(label)}</span>`;
    node.querySelector('input').onchange = () => toggleFilter(key, value, false);
    box.appendChild(node);
  });
  return box;
}

// ---------------------------------------------------------------- detail
function openModal(title, bodyNode, narrow = false) {
  $('#modalTitle').textContent = title;
  const body = $('#modalBody');
  body.innerHTML = '';
  body.appendChild(bodyNode);
  $('#modal').classList.toggle('narrow', narrow);
  $('#overlay').classList.add('open');
  document.body.style.overflow = 'hidden';
  $('#overlay').scrollTop = 0;
}

function closeModal() {
  $('#overlay').classList.remove('open');
  document.body.style.overflow = '';
}

async function openDetail(id) {
  const data = await api(`/api/listings/${id}`);
  const l = data.listing;
  const box = el('div');

  const checkClass = { 'povoljno': 'good', 'u rangu tržišta': 'mid', 'skupo': 'bad' };
  const priceCheck = data.price_check
    ? `<div class="price-check ${checkClass[data.price_check.label]}">
         ${data.price_check.label === 'povoljno' ? '▼' : data.price_check.label === 'skupo' ? '▲' : '≈'}
         Cijena je <strong>${data.price_check.label}</strong> —
         ${data.price_check.delta_pct > 0 ? '+' : ''}${data.price_check.delta_pct}% u odnosu na medijan
         (${eur(data.price_check.median)}, uzorak ${data.price_check.sample} sličnih)
       </div>` : '';

  box.innerHTML = `
    <div class="detail-hero">
      <div>
        <img src="${l.images[0]}" alt="${esc(l.title)}">
        <div class="section-title">Opis</div>
        <p style="margin:0;color:var(--text-dim);line-height:1.6">${esc(l.description)}</p>
      </div>
      <div>
        <div class="detail-price">${eur(l.price_eur)}</div>
        <div class="detail-sub">
          ${l.price_negotiable ? 'Cijena po dogovoru · ' : ''}${l.vat_deductible ? 'PDV se može odbiti' : 'PDV nije iskaziv'}
        </div>
        ${priceCheck}
        <table class="spec-table">
          <tr><td>Prva registracija</td><td>${l.first_registration.replace('-', '/')}</td></tr>
          <tr><td>Kilometraža</td><td>${num(l.mileage_km)} km</td></tr>
          <tr><td>Gorivo</td><td>${FUEL[l.fuel] || l.fuel}</td></tr>
          <tr><td>Snaga</td><td>${l.power_kw} kW (${l.power_hp} KS)</td></tr>
          <tr><td>Mjenjač</td><td>${TRANSMISSION[l.transmission]}</td></tr>
          <tr><td>Pogon</td><td>${DRIVE[l.drive]}</td></tr>
          <tr><td>Karoserija</td><td>${BODY[l.body_type] || l.body_type}</td></tr>
          <tr><td>Vrata / sjedala</td><td>${l.doors} / ${l.seats}</td></tr>
          <tr><td>Boja</td><td>${esc(l.colour)}</td></tr>
          ${l.fuel === 'electric'
            ? `<tr><td>Baterija</td><td>${l.battery_kwh} kWh</td></tr>
               <tr><td>Doseg</td><td>${l.range_km} km</td></tr>
               <tr><td>Potrošnja</td><td>${l.consumption} kWh/100 km</td></tr>`
            : `<tr><td>Potrošnja</td><td>${l.consumption} l/100 km</td></tr>
               <tr><td>CO₂</td><td>${l.co2_g_km} g/km</td></tr>
               <tr><td>Obujam motora</td><td>${num(l.engine_ccm)} cm³</td></tr>`}
          <tr><td>Prtljažnik</td><td>${num(l.cargo_l)} l</td></tr>
          <tr><td>Vučna masa</td><td>${l.tow_kg ? num(l.tow_kg) + ' kg' : '—'}</td></tr>
          <tr><td>Broj vlasnika</td><td>${l.owners || '—'}</td></tr>
          <tr><td>Servisna knjiga</td><td>${l.service_history ? 'Da' : 'Ne'}</td></tr>
          <tr><td>Bez štete</td><td>${l.accident_free ? 'Da' : 'Ne'}</td></tr>
          <tr><td>VIN</td><td style="font-family:ui-monospace,monospace;font-size:12px">${esc(l.vin)}</td></tr>
        </table>
      </div>
    </div>

    <div class="section-title">Trošak držanja (procjena, 15.000 km/god)</div>
    <div class="tco-grid">
      <div class="tco-cell"><div class="k">Gorivo / struja</div><div class="v">${eur(data.tco.energy_year)}</div></div>
      <div class="tco-cell"><div class="k">Servis</div><div class="v">${eur(data.tco.service_year)}</div></div>
      <div class="tco-cell"><div class="k">Osiguranje</div><div class="v">${eur(data.tco.insurance_year)}</div></div>
      <div class="tco-cell"><div class="k">Gume + porez</div><div class="v">${eur(data.tco.tyres_year + data.tco.tax_year)}</div></div>
      <div class="tco-cell total"><div class="k">Ukupno godišnje</div><div class="v">${eur(data.tco.running_year)}</div></div>
      <div class="tco-cell total"><div class="k">3 god. s amortizacijom</div><div class="v">${eur(data.tco.total_3y)}</div></div>
    </div>

    <div class="section-title">Oprema (${l.equipment.length})</div>
    <div class="equip-grid">${l.equipment.map((e) => `<span class="equip">${esc(e)}</span>`).join('')}</div>

    <div class="section-title">Prodavač</div>
    <div style="display:flex;align-items:center;gap:12px">
      <div>
        <strong>${esc(l.seller.name)}</strong>
        ${l.seller.rating ? `<span style="color:var(--text-dim)"> · ★ ${l.seller.rating} (${l.seller.reviews})</span>` : ''}
        <div style="color:var(--text-dim);font-size:13px">
          ${esc(l.seller.city)}, ${esc(l.seller.country)} ·
          ${l.seller.type === 'dealer' ? 'Ovlašteni prodavač' : 'Privatna prodaja'}
          ${l.seller.phone_verified ? ' · ✓ broj potvrđen' : ''}
        </div>
      </div>
    </div>`;

  const actions = el('div');
  actions.style.cssText = 'display:flex;gap:10px;margin-top:22px;flex-wrap:wrap';
  const cmp = el('button', 'btn', '⇄ Dodaj u usporedbu');
  cmp.onclick = () => { addToCompare(l); closeModal(); };
  const sim = el('button', 'btn', `Slični oglasi (${data.similar.length})`);
  sim.onclick = () => showSimilar(data.similar);
  actions.appendChild(cmp);
  actions.appendChild(sim);
  box.appendChild(actions);

  openModal(l.title, box);
}

function showSimilar(similar) {
  const box = el('div', 'grid');
  similar.forEach((l) => box.appendChild(card(l)));
  openModal('Slični oglasi', box);
}

// ---------------------------------------------------------------- compare
function addToCompare(listing) {
  if (state.compare.find((l) => l.id === listing.id)) return;
  if (state.compare.length >= 4) state.compare.shift();
  state.compare.push(listing);
  renderTray();
}

function renderTray() {
  const tray = $('#tray');
  const items = $('#trayItems');
  items.innerHTML = '';
  state.compare.forEach((l) => {
    const node = el('div', 'tray-item', `<img src="${l.images[0]}" alt="${esc(l.title)}">`);
    const remove = el('button', null, '×');
    remove.onclick = () => {
      state.compare = state.compare.filter((x) => x.id !== l.id);
      renderTray();
    };
    node.appendChild(remove);
    node.title = l.title;
    items.appendChild(node);
  });
  tray.classList.toggle('open', state.compare.length > 0);
  $('#doCompare').disabled = state.compare.length < 2;
}

async function openCompare() {
  if (state.compare.length < 2) return;
  const data = await api('/api/compare', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ids: state.compare.map((l) => l.id), annual_km: 15000 }),
  });

  const rows = [
    ['Cijena', (l) => eur(l.price_eur), (l) => -l.price_eur],
    ['Godište', (l) => l.first_registration.replace('-', '/'), (l) => l.year],
    ['Kilometraža', (l) => num(l.mileage_km) + ' km', (l) => -l.mileage_km],
    ['Gorivo', (l) => FUEL[l.fuel] || l.fuel, null],
    ['Snaga', (l) => `${l.power_hp} KS`, (l) => l.power_hp],
    ['Mjenjač', (l) => TRANSMISSION[l.transmission], null],
    ['Pogon', (l) => DRIVE[l.drive], null],
    ['Sjedala', (l) => l.seats, (l) => l.seats],
    ['Prtljažnik', (l) => num(l.cargo_l) + ' l', (l) => l.cargo_l],
    ['Vučna masa', (l) => (l.tow_kg ? num(l.tow_kg) + ' kg' : '—'), (l) => l.tow_kg],
    ['Potrošnja', (l) => l.consumption + (l.fuel === 'electric' ? ' kWh' : ' l'), (l) => -l.consumption],
    ['Oprema', (l) => l.equipment.length + ' stavki', (l) => l.equipment.length],
    ['Trošak/god', (l) => eur(data.tco[l.id].running_year), (l) => -data.tco[l.id].running_year],
    ['3 god. ukupno', (l) => eur(data.tco[l.id].total_3y), (l) => -data.tco[l.id].total_3y],
    ['Cijena po km', (l) => data.tco[l.id].cost_per_km.toFixed(2) + ' €', (l) => -data.tco[l.id].cost_per_km],
  ];

  const table = el('table', 'compare-table');
  table.innerHTML = `<thead><tr><th></th>${data.listings
    .map((l) => `<th>${esc(l.make)} ${esc(l.model)}<br><small style="font-weight:400;color:var(--text-dim)">${esc(l.variant)}</small></th>`)
    .join('')}</tr></thead>`;
  const body = el('tbody');
  rows.forEach(([label, render, rank]) => {
    let bestId = null;
    if (rank) {
      const scored = data.listings.map((l) => ({ id: l.id, v: rank(l) }));
      const best = Math.max(...scored.map((s) => s.v));
      // Only mark a winner when there actually is one.
      if (scored.filter((s) => s.v === best).length < scored.length) {
        bestId = scored.find((s) => s.v === best).id;
      }
    }
    const tr = el('tr');
    tr.innerHTML = `<td class="label">${esc(label)}</td>` + data.listings
      .map((l) => `<td class="${l.id === bestId ? 'best' : ''}">${render(l)}</td>`).join('');
    body.appendChild(tr);
  });
  table.appendChild(body);

  const wrap = el('div');
  wrap.style.overflowX = 'auto';
  wrap.appendChild(table);
  openModal('Usporedba vozila', wrap);
}

// ---------------------------------------------------------------- wizard
const answers = {};
let stepIndex = 0;

async function openWizard() {
  if (!state.wizard) state.wizard = (await api('/api/wizard')).steps;
  stepIndex = 0;
  state.wizard.forEach((step) => {
    if (answers[step.id] === undefined) {
      answers[step.id] = step.type === 'multi' ? [] : (step.type === 'budget' ? 25000 : null);
    }
  });
  renderWizardStep();
}

function renderWizardStep() {
  const steps = state.wizard;
  const step = steps[stepIndex];
  const box = el('div');

  const progress = el('div', 'wizard-progress', '<i></i>');
  progress.querySelector('i').style.width = `${(stepIndex / steps.length) * 100}%`;
  box.appendChild(progress);

  const wrap = el('div', 'wizard-step');
  wrap.appendChild(el('h3', null, esc(step.question)));
  if (step.help) wrap.appendChild(el('p', 'help', esc(step.help)));

  const grid = el('div', 'opt-grid');
  step.options.forEach((option) => {
    const current = answers[step.id];
    const isOn = step.type === 'multi'
      ? current.includes(option.value)
      : String(current) === String(option.value);
    const btn = el('button', 'opt' + (isOn ? ' on' : ''),
      `<span class="dot">✓</span><span>${esc(option.label)}</span>`);
    btn.onclick = () => {
      if (step.type === 'multi') {
        const list = answers[step.id];
        if (list.includes(option.value)) {
          answers[step.id] = list.filter((v) => v !== option.value);
        } else {
          // "Ništa posebno" is exclusive with the real cargo answers.
          if (option.value === 'none') answers[step.id] = ['none'];
          else {
            const next = [...list.filter((v) => v !== 'none'), option.value];
            answers[step.id] = step.max ? next.slice(-step.max) : next;
          }
        }
        renderWizardStep();
      } else {
        answers[step.id] = option.value;
        if (stepIndex < steps.length - 1) { stepIndex++; renderWizardStep(); }
        else finishWizard();
      }
    };
    grid.appendChild(btn);
  });
  wrap.appendChild(grid);
  box.appendChild(wrap);

  const foot = el('div', 'wizard-foot');
  const back = el('button', 'btn', '← Natrag');
  back.disabled = stepIndex === 0;
  back.onclick = () => { stepIndex--; renderWizardStep(); };
  foot.appendChild(back);
  foot.appendChild(el('div', 'spacer'));
  foot.appendChild(el('span', 'step-count', `Korak ${stepIndex + 1} od ${steps.length}`));

  const isLast = stepIndex === steps.length - 1;
  const next = el('button', 'btn btn-primary', isLast ? 'Pronađi vozila →' : 'Dalje →');
  next.onclick = () => {
    if (isLast) finishWizard();
    else { stepIndex++; renderWizardStep(); }
  };
  foot.appendChild(next);
  box.appendChild(foot);

  openModal('Pronađi auto za svoj život', box, true);
}

async function finishWizard() {
  const payload = { limit: 12 };
  state.wizard.forEach((step) => {
    const value = answers[step.id];
    if (value === null || (Array.isArray(value) && !value.length)) return;
    payload[step.id] = value;
  });

  const loading = el('div');
  loading.innerHTML = '<p style="color:var(--text-dim)">Analiziram ponudu…</p>';
  openModal('Rezultati', loading, true);

  const data = await api('/api/wizard/recommend', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });

  const box = el('div');
  box.appendChild(el('div', 'req-summary', esc(data.summary)));
  box.appendChild(el('p', null,
    `<span style="color:var(--text-dim);font-size:13px">Ocijenjeno ${data.considered} vozila. Rezultat pokazuje koliko auto odgovara tvom profilu, ne koliko je dobar općenito.</span>`));

  data.matches.forEach((match) => {
    const l = match.listing;
    const tone = match.score >= 80 ? 's-high' : match.score >= 65 ? 's-mid' : 's-low';
    const colour = match.score >= 80 ? 'var(--accent)' : match.score >= 65 ? 'var(--brand)' : 'var(--text-faint)';
    const node = el('div', 'match');
    node.innerHTML = `
      <img src="${l.images[0]}" alt="${esc(l.title)}">
      <div>
        <h4>${esc(l.title)}</h4>
        <div class="price">${eur(l.price_eur)}
          <span style="font-size:12px;font-weight:500;color:var(--text-dim)">
            · ${l.first_registration.replace('-', '/')} · ${num(l.mileage_km)} km ·
            ${eur(match.tco.running_year)}/god držanje</span>
        </div>
        <ul class="reasons">
          ${match.pros.map((r) => `<li class="pro"><span class="mark">+</span><span>${esc(r.text)}</span></li>`).join('')}
          ${match.cons.map((r) => `<li class="con"><span class="mark">−</span><span>${esc(r.text)}</span></li>`).join('')}
        </ul>
      </div>
      <div class="score">
        <div class="num ${tone}">${match.score}</div>
        <div class="lbl">poklapanje</div>
        <div class="bar"><i style="width:${match.score}%;background:${colour}"></i></div>
      </div>`;
    node.onclick = () => openDetail(l.id);
    box.appendChild(node);
  });

  const restart = el('button', 'btn', '↺ Promijeni odgovore');
  restart.style.marginTop = '10px';
  restart.onclick = () => { stepIndex = 0; renderWizardStep(); };
  box.appendChild(restart);

  openModal('Vozila za tvoj profil', box);
}

// ---------------------------------------------------------------- suggestions
let suggestTimer = null;
let suggestIndex = -1;

function onQueryChanged() {
  $('#searchbox').classList.toggle('has-value', !!$('#q').value);
}

async function loadSuggestions(value) {
  const box = $('#suggestions');
  if (value.trim().length < 2) { box.classList.remove('open'); return; }
  const data = await api(`/api/suggest?q=${encodeURIComponent(value)}`);
  if (!data.suggestions.length) { box.classList.remove('open'); return; }
  box.innerHTML = '';
  suggestIndex = -1;
  data.suggestions.forEach((s) => {
    const btn = el('button', 'suggestion',
      `<span><span class="type">${s.type === 'query' ? '✦' : '⌕'}</span> ${esc(s.text)}</span>
       <span class="hint">${esc(s.hint)}</span>`);
    btn.onclick = () => {
      $('#q').value = s.text;
      state.q = s.text;
      box.classList.remove('open');
      onQueryChanged();
      runSearch();
    };
    box.appendChild(btn);
  });
  box.classList.add('open');
}

// ---------------------------------------------------------------- url state
function syncUrl() {
  const params = new URLSearchParams();
  if (state.q) params.set('q', state.q);
  for (const [key, value] of Object.entries(state.filters)) {
    if (Array.isArray(value)) value.forEach((v) => params.append(key, v));
    else params.set(key, value);
  }
  if (state.sort !== 'relevance') params.set('sort', state.sort);
  const url = params.toString() ? `?${params}` : location.pathname;
  history.replaceState(null, '', url);
}

function readUrl() {
  const params = new URLSearchParams(location.search);
  const multi = ['make', 'model', 'body_type', 'fuel', 'equipment'];
  const numeric = ['price_min', 'price_max', 'year_min', 'year_max', 'mileage_max',
    'power_min', 'seats_min', 'radius_km'];
  for (const [key, value] of params) {
    if (key === 'q') { state.q = value; $('#q').value = value; }
    else if (key === 'sort') { state.sort = value; $('#sort').value = value; }
    else if (multi.includes(key)) (state.filters[key] ||= []).push(value);
    else state.filters[key] = numeric.includes(key) ? Number(value) : value;
  }
  onQueryChanged();
}

// ---------------------------------------------------------------- boot
async function boot() {
  state.meta = await api('/api/meta');
  state.meta.fuels.forEach((f) => { FUEL[f.value] = f.label; });
  state.meta.body_types.forEach((b) => { BODY[b.value] = b.label; });

  readUrl();
  await runSearch();

  const input = $('#q');
  let debounce = null;
  input.addEventListener('input', () => {
    onQueryChanged();
    clearTimeout(debounce);
    clearTimeout(suggestTimer);
    suggestTimer = setTimeout(() => loadSuggestions(input.value), 140);
    debounce = setTimeout(() => { state.q = input.value; runSearch(); }, 380);
  });
  input.addEventListener('keydown', (event) => {
    const box = $('#suggestions');
    const items = [...box.querySelectorAll('.suggestion')];
    if (event.key === 'Enter') {
      if (suggestIndex >= 0 && items[suggestIndex]) { items[suggestIndex].click(); return; }
      clearTimeout(debounce);
      box.classList.remove('open');
      state.q = input.value;
      runSearch();
    } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      if (!items.length) return;
      event.preventDefault();
      suggestIndex += event.key === 'ArrowDown' ? 1 : -1;
      suggestIndex = Math.max(0, Math.min(items.length - 1, suggestIndex));
      items.forEach((item, i) => item.classList.toggle('active', i === suggestIndex));
    } else if (event.key === 'Escape') {
      box.classList.remove('open');
    }
  });
  document.addEventListener('click', (event) => {
    if (!$('#searchbox').contains(event.target)) $('#suggestions').classList.remove('open');
  });

  $('#clear').onclick = () => {
    input.value = ''; state.q = ''; onQueryChanged();
    $('#suggestions').classList.remove('open');
    runSearch();
  };
  $('#sort').onchange = (event) => { state.sort = event.target.value; runSearch(); };
  $('#more').onclick = () => { state.offset += state.limit; runSearch(true); };
  $('#openWizard').onclick = openWizard;
  $('#modalClose').onclick = closeModal;
  $('#overlay').onclick = (event) => { if (event.target === $('#overlay')) closeModal(); };
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && $('#overlay').classList.contains('open')) closeModal();
    if (event.key === '/' && document.activeElement !== input) { event.preventDefault(); input.focus(); }
  });
  $('#doCompare').onclick = openCompare;
  $('#clearTray').onclick = () => { state.compare = []; renderTray(); };
  $('#railToggle').onclick = () => $('#rail').classList.toggle('open');
}

boot().catch((err) => {
  $('#grid').innerHTML = `<div class="empty"><h3>Greška pri učitavanju</h3><p>${esc(err.message)}</p></div>`;
});
