/* TravelBharat — script.js (depends on data.js for STATE_DATA, loaded before this file) */

const REGION_ORDER = ["North", "South", "East", "West", "Central", "Northeast"];
const VISITED_KEY = 'travelbharat_visited';

const els = {
  searchInput: document.getElementById('searchInput'),
  regionChips: document.getElementById('regionChips'),
  categoryChips: document.getElementById('categoryChips'),
  mapViewBtn: document.getElementById('mapViewBtn'),
  listViewBtn: document.getElementById('listViewBtn'),
  mapPanel: document.getElementById('mapPanel'),
  listPanel: document.getElementById('listPanel'),
  indiaMap: document.getElementById('indiaMap'),
  mapTooltip: document.getElementById('mapTooltip'),
  detailPanel: document.getElementById('detailPanel'),
  detailEmpty: document.getElementById('detailEmpty'),
  detailContent: document.getElementById('detailContent'),
  visitedBadge: document.getElementById('visitedBadge'),
  exploreBtn: document.getElementById('exploreBtn'),
};

let activeRegion = 'all';
let activeCategory = 'all';
let activeId = null;

window.addEventListener('beforeunload', () => {
  if (activeId) {
    sessionStorage.setItem('scrollPos_' + activeId, String(window.scrollY));
  }
});
let searchTerm = '';

/* ---- visited tracking ---- */
function getVisited() {
  try { return JSON.parse(localStorage.getItem(VISITED_KEY) || '[]'); }
  catch { return []; }
}
function addVisited(id) {
  const v = getVisited();
  if (!v.includes(id)) { v.push(id); localStorage.setItem(VISITED_KEY, JSON.stringify(v)); }
  updateVisitedUI();
}
function updateVisitedUI() {
  const v = getVisited();
  if (els.visitedBadge) els.visitedBadge.textContent = v.length;
  document.querySelectorAll('.state').forEach(p => {
    p.classList.toggle('is-visited', v.includes(p.dataset.id));
  });
  document.querySelectorAll('.state-card').forEach(c => {
    c.classList.toggle('is-visited', v.includes(c.dataset.id));
  });
}

/* ---- filters ---- */
function stateMatchesFilters(s) {
  const regionOk = activeRegion === 'all' || s.region === activeRegion;
  const categoryOk = activeCategory === 'all' ||
    (s.attractions || []).some(a => a.category === activeCategory);
  const searchOk = !searchTerm ||
    s.name.toLowerCase().includes(searchTerm) ||
    s.capital?.toLowerCase().includes(searchTerm) ||
    (s.attractions || []).some(a => a.name.toLowerCase().includes(searchTerm));
  return regionOk && categoryOk && searchOk;
}

/* ---- attraction search index ---- */
let ATTRACTION_INDEX = null;
function buildAttractionIndex() {
  const index = [];
  Object.values(STATE_DATA).forEach(s => {
    (s.attractions || []).forEach((a, idx) => {
      index.push({ name: a.name, category: a.category || '', stateId: s.id, stateName: s.name, idx });
    });
  });
  return index;
}
function getAttractionMatches(term, limit = 8) {
  if (!ATTRACTION_INDEX) ATTRACTION_INDEX = buildAttractionIndex();
  if (!term) return [];
  return ATTRACTION_INDEX.filter(a => a.name.toLowerCase().includes(term)).slice(0, limit);
}

/* ---- search suggestions dropdown ---- */
function ensureSuggestionsBox() {
  let box = document.getElementById('searchSuggestions');
  if (!box) {
    box = document.createElement('div');
    box.id = 'searchSuggestions';
    box.className = 'search-suggestions';
    els.searchInput.parentElement.style.position = 'relative';
    els.searchInput.insertAdjacentElement('afterend', box);
  }
  return box;
}
function renderSuggestions(matches) {
  const box = ensureSuggestionsBox();
  if (!matches.length) { box.classList.remove('show'); box.innerHTML = ''; return; }
  box.innerHTML = matches.map(m => `
    <button class="suggestion-item" data-state="${m.stateId}" data-idx="${m.idx}">
      <span class="sg-name">${m.name}</span>
      <span class="sg-state">${m.stateName}${m.category ? ' · ' + m.category : ''}</span>
    </button>
  `).join('');
  box.classList.add('show');
}
function hideSuggestions() {
  const box = document.getElementById('searchSuggestions');
  if (box) { box.classList.remove('show'); box.innerHTML = ''; }
}
function goToAttraction(stateId, attrIdx) {
  hideSuggestions();
  els.searchInput.value = '';
  searchTerm = '';
  applyMapFilters();
  applyListFilters();
  setView('map');
  selectState(stateId);
  setTimeout(() => {
    const card = document.querySelector(`.attraction[data-state="${stateId}"][data-idx="${attrIdx}"]`);
    if (card) {
      card.scrollIntoView({ behavior: 'smooth', block: 'center' });
      card.classList.add('attr-highlight');
      setTimeout(() => card.classList.remove('attr-highlight'), 1800);
    }
  }, 150);
}
function wireSearchAutocomplete() {
  if (!els.searchInput) return;
  els.searchInput.addEventListener('input', e => {
    renderSuggestions(getAttractionMatches(e.target.value.trim().toLowerCase()));
  });
  els.searchInput.addEventListener('focus', () => {
    const term = els.searchInput.value.trim().toLowerCase();
    if (term) renderSuggestions(getAttractionMatches(term));
  });
  els.searchInput.addEventListener('keydown', e => {
    if (e.key === 'Escape') hideSuggestions();
  });
  document.addEventListener('click', e => {
    if (!e.target.closest('.search-suggestions') && e.target !== els.searchInput) hideSuggestions();
  });
  els.searchInput.parentElement.addEventListener('click', e => {
    const item = e.target.closest('.suggestion-item');
    if (!item) return;
    goToAttraction(item.dataset.state, Number(item.dataset.idx));
  });
}

/* ---- image loading ---- */
function makeImg(src, alt, cls = '') {
  return `<div class="img-wrap ${cls}">
    <div class="img-skeleton"></div>
    <img src="${src}" alt="${alt}" loading="lazy"
      onload="this.classList.add('loaded');this.previousElementSibling.style.display='none'"
      onerror="this.style.display='none';this.previousElementSibling.style.display='none';this.parentElement.classList.add('img-error')">
  </div>`;
}

/* ---- detail panel ---- */
function showFullpage() {
  document.querySelector('.hero')?.style.setProperty('display', 'none');
  document.querySelector('.controls')?.style.setProperty('display', 'none');
  document.querySelector('.controls-extra')?.style.setProperty('display', 'none');
  els.mapPanel?.style.setProperty('display', 'none');
  els.listPanel?.style.setProperty('display', 'none');
  els.detailPanel.style.setProperty('grid-column', '1 / -1');
  els.detailPanel.style.setProperty('max-height', 'none');
  els.detailPanel.style.setProperty('position', 'static');
}

function hideFullpage() {
  document.querySelector('.hero')?.style.removeProperty('display');
  document.querySelector('.controls')?.style.removeProperty('display');
  document.querySelector('.controls-extra')?.style.removeProperty('display');
  els.mapPanel?.style.removeProperty('display');
  els.listPanel?.style.removeProperty('display');
  els.detailPanel.style.removeProperty('grid-column');
  els.detailPanel.style.removeProperty('max-height');
  els.detailPanel.style.removeProperty('position');
}

function wire3DTilt() {
  document.querySelectorAll('.attr-img').forEach(wrap => {
    wrap.addEventListener('mousemove', e => {
      const r = wrap.getBoundingClientRect();
      const dx = (e.clientX - r.left - r.width/2) / (r.width/2);
      const dy = (e.clientY - r.top - r.height/2) / (r.height/2);
      wrap.style.transform = `perspective(600px) rotateX(${-dy*14}deg) rotateY(${dx*18}deg) scale3d(1.05,1.05,1.05)`;
      wrap.style.boxShadow = `${-dx*14}px ${dy*10}px 28px rgba(0,0,0,0.45)`;
    });
    wrap.addEventListener('mouseleave', () => {
      wrap.style.transform = '';
      wrap.style.boxShadow = '';
    });
  });
}

function selectState(id) {
  const s = STATE_DATA[id];
  if (!s) return;
  activeId = id;
  addVisited(id);
  history.replaceState(null, '', `?state=${id}`);

  els.detailEmpty.style.display = 'none';
  els.detailContent.classList.remove('show');

  const langs = (s.language || []).join(', ');
  const heroImg = s.heroImg || '';
  const heroVideo = s.heroVideo || '';
  const heroColor = s.heroColor || '#16294A';

  // stats
  const stats = s.stats;
  const statsHtml = stats ? `
    <div class="detail-section">
      <h3>State at a glance</h3>
      <div class="stats-grid">
        ${stats.area ? `<div class="stat-box"><div class="stat-val">${stats.area}</div><div class="stat-label">Area (km²)</div></div>` : ''}
        ${stats.population ? `<div class="stat-box"><div class="stat-val">${stats.population}</div><div class="stat-label">Population</div></div>` : ''}
        ${stats.literacy ? `<div class="stat-box"><div class="stat-val">${stats.literacy}</div><div class="stat-label">Literacy</div></div>` : ''}
        ${stats.density ? `<div class="stat-box"><div class="stat-val">${stats.density}</div><div class="stat-label">Density /km²</div></div>` : ''}
      </div>
    </div>` : '';

  const attractionsHtml = (s.attractions || []).map((a, idx) => `
    <div class="attraction" data-state="${s.id}" data-idx="${idx}" role="button" tabindex="0" aria-label="View full details of ${a.name}">
      ${a.img ? makeImg(a.img, a.name, 'attr-img') : ''}
      <button class="attr-add-btn" data-attr-add data-state="${s.id}" data-idx="${idx}" title="Add to your trip itinerary">+</button>
      <div class="attr-body">
        ${a.category ? `<span class="a-tag">${a.categoryIcon || ''} ${a.category}</span>` : ''}
        <div class="a-name">${a.name}</div>
        <p class="a-desc">${a.description || ''}</p>
        <span class="a-more">View full details →</span>
      </div>
    </div>
  `).join('');

  const FOOD_ICONS = ['🍛', '🍲', '🥘', '🍢', '🍚', '🍥', '🥧', '🍜'];
  const FEST_ICONS = ['🎉', '🪔', '🎊', '🕉️', '🥁', '🎇', '🏮', '🎆'];

  const foodHtml = (s.food || []).map((f, i) => `
    <div class="ff-card">
      <span class="ff-icon">${FOOD_ICONS[i % FOOD_ICONS.length]}</span>
      <span class="ff-name">${f}</span>
    </div>
  `).join('');
  const festHtml = (s.festivals || []).map((f, i) => `
    <div class="ff-card fest">
      <span class="ff-icon">${FEST_ICONS[i % FEST_ICONS.length]}</span>
      <span class="ff-name">${f}</span>
    </div>
  `).join('');

  els.detailContent.innerHTML = `
    <button class="detail-close" id="detailCloseBtn">← Back to map</button>

    <div class="state-hero" style="--hero-color:${heroColor}">
      ${heroVideo
        ? `<div class="hero-video-wrap"><video class="hero-video" autoplay muted loop playsinline preload="metadata"><source src="${heroVideo}" type="video/mp4"></video></div>`
        : (heroImg ? makeImg(heroImg, s.name + ' India', 'hero-img-wrap') : '')}
      <div class="state-hero-overlay">
        <div class="detail-eyebrow">${s.region} India</div>
        <h2>${s.name}</h2>
        <div class="hero-actions">
          <div class="hero-actions-inline">
            <button class="share-btn" id="shareBtn" title="Share this state">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><line x1="8.59" y1="13.51" x2="15.42" y2="17.49"/><line x1="15.41" y1="6.51" x2="8.59" y2="10.49"/></svg>
              Share
            </button>
            <a class="directions-btn" target="_blank" rel="noopener"
               href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent((s.capital || s.name) + ', ' + s.name + ', India')}"
               title="Get directions to ${s.capital || s.name}">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 10c0 6-9 12-9 12s-9-6-9-12a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></svg>
              Directions
            </a>
          </div>
          <button class="itinerary-btn" id="itineraryBtn" title="Add this state to your trip itinerary">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M20 7h-3V5a2 2 0 0 0-2-2H9a2 2 0 0 0-2 2v2H4a1 1 0 0 0-1 1v11a1 1 0 0 0 1 1h16a1 1 0 0 0 1-1V8a1 1 0 0 0-1-1zM9 5h6v2H9z"/></svg>
            <span data-itinerary-label>Add to Trip</span>
          </button>
        </div>
      </div>
    </div>


    <div class="detail-body">

      <p class="detail-desc">${s.description || ''}</p>

      ${stats ? `
      <div class="stats-grid">
        ${stats.area ? `<div class="stat-box"><div class="stat-val">${stats.area}</div><div class="stat-label">Area</div></div>` : ''}
        ${stats.population ? `<div class="stat-box"><div class="stat-val">${stats.population}</div><div class="stat-label">Population</div></div>` : ''}
        ${stats.literacy ? `<div class="stat-box"><div class="stat-val">${stats.literacy}</div><div class="stat-label">Literacy</div></div>` : ''}
      </div>` : ''}

      <div class="detail-section weather-section">
        <h3>Current weather in ${s.capital || s.name}</h3>
        <div class="weather-card" id="weatherCard">
          <div class="weather-skeleton">Fetching live weather…</div>
        </div>
      </div>

      ${s.bestTime ? `
        <div class="best-time-card">
          <div class="bt-months">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/></svg>
            Best time: ${s.bestTime.months}
          </div>
          <p class="bt-reason">${s.bestTime.reason}</p>
        </div>` : ''}

      ${s.funFact ? `
        <div class="fun-fact-card">
          <span class="ff-bulb">💡</span>
          <p>${s.funFact}</p>
        </div>` : ''}

      ${attractionsHtml ? `<div class="detail-section"><h3>Top attractions</h3>${attractionsHtml}</div>` : ''}

      ${foodHtml ? `<div class="detail-section"><h3>Local food</h3><div class="ff-grid">${foodHtml}</div></div>` : ''}
      ${festHtml ? `<div class="detail-section"><h3>Festivals</h3><div class="ff-grid">${festHtml}</div></div>` : ''}

    </div>
  `;

  requestAnimationFrame(() => els.detailContent.classList.add('show'));

  showFullpage();
  window.scrollTo({ top: 0, behavior: 'smooth' });

  document.getElementById('detailCloseBtn').addEventListener('click', () => {
    hideFullpage();
    activeId = null;
    history.replaceState(null, '', window.location.pathname);
    els.detailEmpty.style.display = '';
    els.detailContent.classList.remove('show');
    applyMapFilters();
    applyListFilters();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  });

  document.getElementById('shareBtn')?.addEventListener('click', async () => {
    const btn = document.getElementById('shareBtn');
    const text = `🗺️ Explore ${s.name}, ${s.region} India!\nCapital: ${s.capital} · Language: ${(s.language||[]).join(', ')}\n${s.description || ''}\n\n#TravelBharat #India #${s.name.replace(/\s/g,'')}`;
    const title = `TravelBharat — ${s.name}`;

    const setCopiedState = () => {
      if (btn) { btn.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="20 6 9 17 4 12"/></svg> Copied!`; setTimeout(() => { btn.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><line x1="8.59" y1="13.51" x2="15.42" y2="17.49"/><line x1="15.41" y1="6.51" x2="8.59" y2="10.49"/></svg> Share`; }, 2000); }
    };

    // try to fetch the hero image as a shareable file
    let imgFile = null;
    if (heroImg) {
      try {
        const resp = await fetch(heroImg);
        const blob = await resp.blob();
        const ext = (blob.type.split('/')[1] || 'jpg').split('+')[0];
        imgFile = new File([blob], `${s.name.replace(/\s/g,'-')}.${ext}`, { type: blob.type });
      } catch (e) {
        imgFile = null; // CORS or network issue — fall back to text-only share
      }
    }

    if (navigator.share) {
      const shareData = { title, text };
      if (imgFile && navigator.canShare && navigator.canShare({ files: [imgFile] })) {
        shareData.files = [imgFile];
      }
      try {
        await navigator.share(shareData);
      } catch (err) {
        // user cancelled or share failed — no-op
      }
    } else {
      navigator.clipboard.writeText(text).then(setCopiedState);
    }
  });


  applyMapFilters();
  applyListFilters();

  setTimeout(() => { wire3DTilt(); wireLightbox(); }, 150);
  loadWeather(s.capital || s.name);

  wireItineraryButton(document.getElementById('itineraryBtn'), {
    key: 'state:' + s.id,
    type: 'state',
    stateId: s.id,
    stateName: s.name,
    stateRegion: s.region,
    heroColor: s.heroColor || '',
    img: heroImg,
  });

  document.querySelectorAll('[data-attr-add]').forEach(btn => {
    const stateId = btn.dataset.state;
    const idx = Number(btn.dataset.idx);
    const attraction = (STATE_DATA[stateId]?.attractions || [])[idx];
    if (!attraction) return;
    wireItineraryButton(btn, {
      key: 'attr:' + stateId + ':' + idx,
      type: 'attraction',
      stateId: stateId,
      stateName: STATE_DATA[stateId].name,
      attractionIdx: idx,
      attractionName: attraction.name,
      category: attraction.category || '',
      img: attraction.img || '',
    }, { on: '✓', off: '+' });
  });
}

/* ---- live weather (Open-Meteo, no API key needed) ---- */
const WEATHER_CACHE = {};              // { cityKey: { data, ts } }
const WEATHER_TTL_MS = 30 * 60 * 1000; // 30 min

const WEATHER_CODE_MAP = {
  0:  ['☀️', 'Clear sky'],
  1:  ['🌤️', 'Mostly clear'],
  2:  ['⛅', 'Partly cloudy'],
  3:  ['☁️', 'Overcast'],
  45: ['🌫️', 'Fog'],
  48: ['🌫️', 'Depositing rime fog'],
  51: ['🌦️', 'Light drizzle'],
  53: ['🌦️', 'Drizzle'],
  55: ['🌧️', 'Dense drizzle'],
  61: ['🌧️', 'Light rain'],
  63: ['🌧️', 'Rain'],
  65: ['🌧️', 'Heavy rain'],
  66: ['🌧️', 'Freezing rain'],
  67: ['🌧️', 'Freezing rain'],
  71: ['🌨️', 'Light snow'],
  73: ['🌨️', 'Snow'],
  75: ['❄️', 'Heavy snow'],
  80: ['🌦️', 'Rain showers'],
  81: ['🌧️', 'Rain showers'],
  82: ['⛈️', 'Violent rain showers'],
  95: ['⛈️', 'Thunderstorm'],
  96: ['⛈️', 'Thunderstorm with hail'],
  99: ['⛈️', 'Thunderstorm with hail'],
};
function weatherIconAndDesc(code) {
  return WEATHER_CODE_MAP[code] || ['🌡️', 'Weather'];
}

async function geocodeCity(city) {
  const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(city)}&count=1&language=en&format=json&country=IN`;
  const res = await fetch(url);
  if (!res.ok) throw new Error('geocode failed');
  const data = await res.json();
  const hit = data?.results?.[0];
  if (!hit) throw new Error('no geocode match');
  return { lat: hit.latitude, lon: hit.longitude };
}

async function fetchLiveWeather(city) {
  const key = city.toLowerCase();
  const cached = WEATHER_CACHE[key];
  if (cached && (Date.now() - cached.ts) < WEATHER_TTL_MS) return cached.data;

  const { lat, lon } = await geocodeCity(city);
  const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}` +
    `&current=temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,wind_speed_10m` +
    `&timezone=auto`;
  const res = await fetch(url);
  if (!res.ok) throw new Error('forecast failed');
  const json = await res.json();
  const cur = json.current;
  if (!cur) throw new Error('no current weather');

  const data = {
    temp: Math.round(cur.temperature_2m),
    feelsLike: Math.round(cur.apparent_temperature),
    humidity: cur.relative_humidity_2m,
    windKmh: Math.round(cur.wind_speed_10m),
    code: cur.weather_code,
  };
  WEATHER_CACHE[key] = { data, ts: Date.now() };
  return data;
}

async function loadWeather(city) {
  const card = document.getElementById('weatherCard');
  if (!card) return;
  try {
    const w = await fetchLiveWeather(city);
    const [icon, desc] = weatherIconAndDesc(w.code);
    card.innerHTML = `
      <div class="weather-icon-badge">${icon}</div>
      <div class="weather-main-col">
        <div class="weather-temp-row">
          <span class="weather-temp">${w.temp}°C</span>
          <span class="weather-condition-chip">${desc}</span>
        </div>
        <div class="weather-stats-row">
          <span class="weather-stat">🤔 Feels ${w.feelsLike}°C</span>
          <span class="weather-stat">💧 ${w.humidity}%</span>
          <span class="weather-stat">💨 ${w.windKmh} km/h</span>
        </div>
      </div>
    `;
  } catch (err) {
    card.innerHTML = `<div class="weather-error">Weather unavailable right now</div>`;
  }
}

/* ---- attraction cards: navigate to full detail page ---- */
function wireLightbox() {
  document.querySelectorAll('.attraction[data-state]').forEach(card => {
    const goToDetail = () => {
      const state = card.getAttribute('data-state');
      const idx = card.getAttribute('data-idx');
      window.location.href = `attraction.html?state=${encodeURIComponent(state)}&i=${encodeURIComponent(idx)}`;
    };
    card.addEventListener('click', goToDetail);
    card.addEventListener('keydown', e => {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); goToDetail(); }
    });
  });
}

/* ---- list panel ---- */
function buildListPanel() {
  const groups = {};
  REGION_ORDER.forEach(r => groups[r] = []);
  Object.values(STATE_DATA).sort((a, b) => a.name.localeCompare(b.name))
    .forEach(s => (groups[s.region] = groups[s.region] || []).push(s));

  els.listPanel.innerHTML = '';
  REGION_ORDER.forEach(region => {
    const list = groups[region];
    if (!list?.length) return;
    const section = document.createElement('div');
    section.className = 'region-group';
    section.dataset.region = region;
    section.innerHTML = `<h3>${region}</h3><div class="state-grid"></div>`;
    const grid = section.querySelector('.state-grid');
    list.forEach(s => {
      const btn = document.createElement('button');
      btn.className = 'state-card';
      btn.dataset.id = s.id;
      btn.style.setProperty('--accent', s.heroColor || '#E0A526');
      btn.innerHTML = `
        <span class="card-dot" style="background:${s.heroColor || '#E0A526'}"></span>
        <span class="name">${s.name}</span>
        <span class="cap">${s.capital}</span>
        <span class="region-tag">${s.region}</span>
      `;
      btn.addEventListener('click', () => selectState(s.id));
      grid.appendChild(btn);
    });
    els.listPanel.appendChild(section);
  });
}

function applyListFilters() {
  document.querySelectorAll('.region-group').forEach(group => {
    let vis = 0;
    group.querySelectorAll('.state-card').forEach(card => {
      const s = STATE_DATA[card.dataset.id];
      const show = stateMatchesFilters(s);
      card.style.display = show ? '' : 'none';
      if (show) vis++;
      card.classList.toggle('is-selected', card.dataset.id === activeId);
    });
    group.style.display = vis ? '' : 'none';
  });
  updateVisitedUI();
}

/* ---- map ---- */
function applyMapFilters() {
  document.querySelectorAll('.state').forEach(path => {
    const s = STATE_DATA[path.dataset.id];
    const matches = s ? stateMatchesFilters(s) : true;
    path.classList.toggle('is-dim', !matches);
    path.classList.toggle('is-selected', path.dataset.id === activeId);
  });
  updateVisitedUI();
}

function wireMap() {
  els.indiaMap.querySelectorAll('.state').forEach(path => {
    const id = path.dataset.id;
    path.addEventListener('click', () => selectState(id));
    path.addEventListener('keydown', e => {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); selectState(id); }
    });
    path.addEventListener('mouseenter', e => showTooltip(e, path.dataset.name, id));
    path.addEventListener('mousemove', e => positionTooltip(e));
    path.addEventListener('mouseleave', hideTooltip);
  });
}

function showTooltip(e, name, id) {
  const s = STATE_DATA[id];
  els.mapTooltip.innerHTML = `
    <span class="tt-name">${name}</span>
    ${s?.capital ? `<span class="tt-cap">${s.capital}</span>` : ''}
  `;
  els.mapTooltip.classList.add('show');
  positionTooltip(e);
}
function positionTooltip(e) {
  const stage = els.mapTooltip.parentElement.getBoundingClientRect();
  els.mapTooltip.style.left = (e.clientX - stage.left) + 'px';
  els.mapTooltip.style.top = (e.clientY - stage.top) + 'px';
}
function hideTooltip() { els.mapTooltip.classList.remove('show'); }

/* ---- controls ---- */
function wireControls() {
  els.searchInput?.addEventListener('input', e => {
    searchTerm = e.target.value.trim().toLowerCase();
    applyMapFilters();
    applyListFilters();
  });

  els.regionChips?.addEventListener('click', e => {
    const btn = e.target.closest('.chip');
    if (!btn) return;
    activeRegion = btn.dataset.region;
    els.regionChips.querySelectorAll('.chip').forEach(c => c.classList.toggle('active', c === btn));
    applyMapFilters();
    applyListFilters();
  });

  els.categoryChips?.addEventListener('click', e => {
    const btn = e.target.closest('.chip');
    if (!btn) return;
    activeCategory = btn.dataset.category;
    els.categoryChips.querySelectorAll('.chip').forEach(c => c.classList.toggle('active', c === btn));
    applyMapFilters();
    applyListFilters();
  });

  els.mapViewBtn?.addEventListener('click', () => setView('map'));
  els.listViewBtn?.addEventListener('click', () => setView('list'));

  els.exploreBtn?.addEventListener('click', () => {
    const all = Object.keys(STATE_DATA);
    const unvisited = all.filter(id => !getVisited().includes(id));
    const pool = unvisited.length ? unvisited : all;
    const pick = pool[Math.floor(Math.random() * pool.length)];
    setView('map');
    setTimeout(() => selectState(pick), 100);
  });
}

function setView(view) {
  const isMap = view === 'map';
  els.mapPanel?.classList.toggle('hide', !isMap);
  els.listPanel?.classList.toggle('show', !isMap);
  els.mapViewBtn?.classList.toggle('active', isMap);
  els.listViewBtn?.classList.toggle('active', !isMap);
  els.mapViewBtn?.setAttribute('aria-selected', String(isMap));
  els.listViewBtn?.setAttribute('aria-selected', String(!isMap));
}

/* ---- animated stat counters ---- */
function animateCounters() {
  document.querySelectorAll('.hero-stat .num[data-target]').forEach(el => {
    const target = parseInt(el.dataset.target);
    let start = 0;
    const step = () => {
      start += Math.ceil((target - start) / 6);
      el.textContent = start;
      if (start < target) requestAnimationFrame(step);
      else el.textContent = target;
    };
    requestAnimationFrame(step);
  });
}

function buildStateOfTheDay() {
  const mediaWrap = document.getElementById('spotlightMedia');
  const nameEl = document.getElementById('spotlightName');
  const metaEl = document.getElementById('spotlightMeta');
  const factEl = document.getElementById('spotlightFact');
  const btnLabel = document.getElementById('spotlightBtnLabel');
  const btn = document.getElementById('spotlightExploreBtn');
  if (!mediaWrap || !nameEl) return;

  const ids = Object.keys(STATE_DATA);
  if (!ids.length) return;

  // Deterministic per-day pick: same state for everyone, changes daily.
  const dayOfYear = Math.floor((Date.now() - new Date(new Date().getFullYear(), 0, 0)) / 86400000);
  const id = ids[dayOfYear % ids.length];
  const s = STATE_DATA[id];
  if (!s) return;

  const heroColor = s.heroColor || '#16294A';
  mediaWrap.style.setProperty('--hero-color', heroColor);

  const mediaHtml = s.heroVideo
    ? `<video class="spotlight-video" autoplay muted loop playsinline preload="metadata"><source src="${s.heroVideo}" type="video/mp4"></video>`
    : (s.heroImg ? `<img class="spotlight-img" src="${s.heroImg}" alt="${s.name}">` : '');

  // Prepend media without touching the existing overlay node (keeps our element refs valid)
  mediaWrap.querySelectorAll('.spotlight-video, .spotlight-img').forEach(el => el.remove());
  mediaWrap.insertAdjacentHTML('afterbegin', mediaHtml);

  nameEl.textContent = s.name;
  const langs = (s.language || []).join(', ');
  metaEl.innerHTML = `
    ${s.capital ? `<span>🏛️ ${s.capital}</span>` : ''}
    ${langs ? `<span>🗣️ ${langs}</span>` : ''}
    ${s.region ? `<span>📍 ${s.region} India</span>` : ''}
  `;

  factEl.textContent = s.funFact || s.description || '';
  btnLabel.textContent = `Explore ${s.name}`;
  btn.onclick = () => selectState(id);
}

/* ---- init ---- */
function init() {
  buildListPanel();
  wireMap();
  wireControls();
  wireSearchAutocomplete();
  buildStateOfTheDay();
  applyMapFilters();
  applyListFilters();
  updateVisitedUI();
  animateCounters();

  if (window.matchMedia('(max-width: 980px)').matches) setView('list');

  // Deep-link support: ?state=xx opens that state's detail directly (used when
  // returning from the attraction detail page).
  const params = new URLSearchParams(window.location.search);
  const deepLinkState = params.get('state');
  if (deepLinkState && STATE_DATA[deepLinkState]) {
    selectState(deepLinkState);

    const savedScroll = sessionStorage.getItem('scrollPos_' + deepLinkState);
    if (savedScroll !== null) {
      sessionStorage.removeItem('scrollPos_' + deepLinkState);
      setTimeout(() => {
        window.scrollTo({ top: parseInt(savedScroll, 10), behavior: 'auto' });
      }, 60);
    }
  }
}
document.addEventListener('DOMContentLoaded', async () => { await window.STATE_DATA_READY; init(); });