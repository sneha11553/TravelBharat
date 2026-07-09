/* TravelBharat — admin.js
   Talks to the real backend (server.js) over the network instead of
   localStorage. The admin session itself lives in an httpOnly cookie set
   by the server — this file just calls the API and surfaces errors.

   All functions here are async and return either data or throw an Error
   with a human-readable message (admin-ui.js catches these and shows them). */

const API_BASE = "/api";

async function apiFetch(path, options = {}) {
  const res = await fetch(`${API_BASE}${path}`, {
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    ...options,
  });
  let body = null;
  try { body = await res.json(); } catch { /* empty body, e.g. 204 */ }
  if (!res.ok) {
    throw new Error((body && body.error) || `Request failed (${res.status})`);
  }
  return body;
}

/* ============ AUTH ============ */

async function checkAuthed() {
  const res = await apiFetch("/auth/me");
  return !!res.authed;
}

async function attemptLogin(password) {
  try {
    await apiFetch("/auth/login", { method: "POST", body: JSON.stringify({ password }) });
    return true;
  } catch {
    return false;
  }
}

async function logout() {
  await apiFetch("/auth/logout", { method: "POST" });
}

/* ============ DESTINATIONS ============ */

async function getEffectiveStates() {
  return apiFetch("/destinations");
}

async function getEffectiveState(id) {
  return apiFetch(`/destinations/${encodeURIComponent(id)}`);
}

// Create (no id) or full-field update (id present) of a destination.
async function upsertState(stateObj) {
  if (stateObj.id) {
    return apiFetch(`/destinations/${encodeURIComponent(stateObj.id)}`, {
      method: "PUT",
      body: JSON.stringify(stateObj),
    });
  }
  return apiFetch("/destinations", { method: "POST", body: JSON.stringify(stateObj) });
}

async function deleteState(id) {
  return apiFetch(`/destinations/${encodeURIComponent(id)}`, { method: "DELETE" });
}

// attrId === -1 means "create new"; otherwise it's the attraction's db id.
async function saveAttraction(stateId, attrId, attractionObj) {
  if (attrId === -1) {
    return apiFetch(`/destinations/${encodeURIComponent(stateId)}/attractions`, {
      method: "POST",
      body: JSON.stringify(attractionObj),
    });
  }
  return apiFetch(`/destinations/${encodeURIComponent(stateId)}/attractions/${attrId}`, {
    method: "PUT",
    body: JSON.stringify(attractionObj),
  });
}

async function deleteAttraction(stateId, attrId) {
  return apiFetch(`/destinations/${encodeURIComponent(stateId)}/attractions/${attrId}`, {
    method: "DELETE",
  });
}

/* ============ SUBMISSIONS / MODERATION ============ */

async function getSubmissions(status) {
  return apiFetch(status ? `/submissions?status=${encodeURIComponent(status)}` : "/submissions");
}

async function approveSubmission(id, reviewNote) {
  return apiFetch(`/submissions/${encodeURIComponent(id)}/approve`, {
    method: "POST",
    body: JSON.stringify({ reviewNote: reviewNote || "" }),
  });
}

async function rejectSubmission(id, reviewNote) {
  return apiFetch(`/submissions/${encodeURIComponent(id)}/reject`, {
    method: "POST",
    body: JSON.stringify({ reviewNote: reviewNote || "" }),
  });
}

/* ============ STATS / AUDIT / EXPORT ============ */

async function getStats() {
  return apiFetch("/admin/stats");
}

async function getAuditLog() {
  return apiFetch("/admin/audit");
}

// Triggers a download of a fresh data.js built from the live database.
function exportDataJs() {
  window.location.href = `${API_BASE}/admin/export`;
}

const CATEGORY_OPTIONS = ["Heritage", "Nature", "Adventure", "Beach", "Wildlife", "Spiritual", "Hill Station", "Food", "Culture", "Urban"];
const CATEGORY_ICONS = { Heritage: "🏛️", Nature: "🌿", Adventure: "🧗", Beach: "🏖️", Wildlife: "🐅", Spiritual: "🛕", "Hill Station": "⛰️", Food: "🍛", Culture: "🎭", Urban: "🏙️" };
