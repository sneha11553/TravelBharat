/* TravelBharat — data-loader.js
   Replaces the old data.js. Fetches live destination data from the
   backend instead of a hardcoded file, and exposes it the same way
   data.js did (window.STATE_DATA) so the rest of the app doesn't need
   to change. STATE_DATA_READY is a promise callers await before
   touching STATE_DATA. */
window.STATE_DATA = {};
window.STATE_DATA_READY = fetch('/api/destinations', { credentials: 'include' })
  .then(res => {
    if (!res.ok) throw new Error('Failed to load destinations (' + res.status + ')');
    return res.json();
  })
  .then(data => {
    Object.assign(window.STATE_DATA, data);
    return window.STATE_DATA;
  })
  .catch(err => {
    console.error('Failed to load destination data:', err);
    return window.STATE_DATA;
  });
