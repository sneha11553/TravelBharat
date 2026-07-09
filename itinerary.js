/* TravelBharat — itinerary.js
   Shared "trip planner" storage + UI helpers.
   Included by index.html, attraction.html, and itinerary.html.
   Storage: localStorage, so it persists across pages on the same browser. */

const ITINERARY_KEY = 'travelbharat_itinerary';

function getItinerary() {
  try { return JSON.parse(localStorage.getItem(ITINERARY_KEY) || '[]'); }
  catch { return []; }
}

function saveItinerary(list) {
  localStorage.setItem(ITINERARY_KEY, JSON.stringify(list));
  refreshItineraryBadges();
}

function isInItinerary(key) {
  return getItinerary().some(item => item.key === key);
}

/* item: { key, type: 'state'|'attraction', stateId, stateName, stateRegion?,
   attractionIdx?, attractionName?, category?, img?, heroColor? } */
function addToItinerary(item) {
  const list = getItinerary();
  if (list.some(i => i.key === item.key)) return list;
  list.push({ ...item, addedAt: Date.now() });
  saveItinerary(list);
  return list;
}

function removeFromItinerary(key) {
  const list = getItinerary().filter(i => i.key !== key);
  saveItinerary(list);
  return list;
}

function clearItinerary() {
  saveItinerary([]);
}

function refreshItineraryBadges() {
  const count = getItinerary().length;
  document.querySelectorAll('.itinerary-badge').forEach(el => {
    el.textContent = String(count);
  });
}

/* Wires a toggle button (add <-> remove) for a given itinerary item.
   labels: { on, off } text shown inside a [data-itinerary-label] child, or the button itself. */
function wireItineraryButton(btn, item, labels) {
  if (!btn) return;
  const onLabel = (labels && labels.on) || 'Added ✓';
  const offLabel = (labels && labels.off) || 'Add to Trip';
  const labelEl = btn.querySelector('[data-itinerary-label]') || btn;

  function render() {
    const active = isInItinerary(item.key);
    btn.classList.toggle('is-added', active);
    labelEl.textContent = active ? onLabel : offLabel;
  }
  render();

  btn.addEventListener('click', e => {
    e.preventDefault();
    e.stopPropagation();
    if (isInItinerary(item.key)) removeFromItinerary(item.key);
    else addToItinerary(item);
    render();
  });
}

/* ---- sharing a trip across devices/browsers via a self-contained link ---- */
function encodeItineraryForShare(list) {
  const json = JSON.stringify(list || getItinerary());
  return btoa(encodeURIComponent(json));
}
function decodeItineraryParam(str) {
  try {
    const parsed = JSON.parse(decodeURIComponent(atob(str)));
    return Array.isArray(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

document.addEventListener('DOMContentLoaded', refreshItineraryBadges);
