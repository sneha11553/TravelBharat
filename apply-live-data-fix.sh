#!/bin/bash
# TravelBharat — apply-live-data-fix.sh
# Run this from inside your TravelBharat project folder:
#   chmod +x apply-live-data-fix.sh
#   ./apply-live-data-fix.sh
#
# What it does:
# 1. Creates data-loader.js (replaces data.js — fetches live data from
#    the backend instead of a hardcoded file).
# 2. Swaps <script src="data.js"> for <script src="data-loader.js">
#    in index.html, attraction.html, itinerary.html.
# 3. Makes script.js wait for the data to load before calling init().
# 4. Makes attraction.html wait for the data before calling
#    renderAttraction().
#
# It's safe to run more than once — each step only changes things if
# they haven't already been changed.

set -e

if [ ! -f "server.js" ] || [ ! -f "data.js" ]; then
  echo "❌ This doesn't look like the TravelBharat project folder (server.js / data.js not found)."
  echo "   cd into your project folder first, then run this script again."
  exit 1
fi

echo "1/4  Creating data-loader.js..."
cat > data-loader.js << 'EOF'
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
EOF

echo "2/4  Swapping data.js -> data-loader.js in HTML files..."
for f in index.html attraction.html itinerary.html; do
  if [ -f "$f" ]; then
    sed -i '' 's/<script src="data.js"><\/script>/<script src="data-loader.js"><\/script>/' "$f"
  fi
done

echo "3/4  Making script.js wait for live data before init()..."
if grep -q "document.addEventListener('DOMContentLoaded', init);" script.js; then
  sed -i '' "s/document.addEventListener('DOMContentLoaded', init);/document.addEventListener('DOMContentLoaded', async () => { await window.STATE_DATA_READY; init(); });/" script.js
fi

echo "4/4  Making attraction.html wait for live data before renderAttraction()..."
if grep -q "  renderAttraction();" attraction.html; then
  sed -i '' 's/  renderAttraction();/  window.STATE_DATA_READY.then(renderAttraction);/' attraction.html
fi

echo ""
echo "✅ Done. Restart your server and hard-refresh the browser:"
echo "   node server.js"
echo "   then open http://localhost:3000/index.html (Cmd+Shift+R)"
