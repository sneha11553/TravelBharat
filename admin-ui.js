/* TravelBharat — admin-ui.js
   Renders the admin dashboard on top of the API client in admin.js.
   Every data call is async now (real network requests instead of
   localStorage), so every render/handler here awaits it. */

let activeTab = "overview";
let moderationFilter = "pending";
let authCheckTimer = null;

const REGION_OPTIONS = ["North", "South", "East", "West", "Central", "Northeast", "Other"];

/* ============ BOOT / AUTH GATE ============ */

function boot() {
  wireLogin();
  wireGlobalButtons();
  refreshAuthView();
  authCheckTimer = setInterval(refreshAuthView, 15000); // catch session expiry
}

async function refreshAuthView() {
  const authed = await checkAuthed().catch(() => false);
  document.getElementById("loginScreen").style.display = authed ? "none" : "flex";
  document.getElementById("dashboard").style.display = authed ? "block" : "none";
  if (authed) renderDashboard();
}

function wireLogin() {
  const form = document.getElementById("loginForm");
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const submitBtn = form.querySelector('button[type="submit"]');
    const pwInput = document.getElementById("pwInput");
    submitBtn.disabled = true;
    try {
      const ok = await attemptLogin(pwInput.value);
      if (ok) {
        document.getElementById("loginError").classList.remove("show");
        pwInput.value = "";
        await refreshAuthView();
      } else {
        document.getElementById("loginError").textContent = "Incorrect password.";
        document.getElementById("loginError").classList.add("show");
      }
    } catch (err) {
      document.getElementById("loginError").textContent = err.message || "Login failed.";
      document.getElementById("loginError").classList.add("show");
    } finally {
      submitBtn.disabled = false;
    }
  });
}

function wireGlobalButtons() {
  document.getElementById("logoutBtn").addEventListener("click", async () => {
    await logout().catch(() => {});
    await refreshAuthView();
  });
  document.getElementById("exportBtn").addEventListener("click", () => exportDataJs());
  document.querySelectorAll(".modal-overlay").forEach((ov) => {
    ov.addEventListener("click", (e) => { if (e.target === ov) closeAllModals(); });
  });
  document.getElementById("tabs").addEventListener("click", (e) => {
    const btn = e.target.closest(".tab-btn");
    if (!btn) return;
    activeTab = btn.dataset.tab;
    renderDashboard();
  });
}

function closeAllModals() {
  document.querySelectorAll(".modal-overlay").forEach((ov) => ov.classList.remove("open"));
}

/* ============ DASHBOARD SHELL ============ */

async function renderDashboard() {
  const el = document.getElementById("tabContent");
  el.innerHTML = `<div class="empty-state">Loading…</div>`;

  try {
    const stats = await getStats();
    document.getElementById("destCount").textContent = stats.totalDestinations;
    document.getElementById("pendingCount").textContent = stats.pendingSubmissions;

    document.querySelectorAll(".tab-btn").forEach((b) => b.classList.toggle("active", b.dataset.tab === activeTab));

    if (activeTab === "overview") el.innerHTML = await renderOverview(stats);
    else if (activeTab === "destinations") el.innerHTML = await renderDestinationsTab();
    else el.innerHTML = await renderModerationTab();

    wireTabContent();
  } catch (err) {
    el.innerHTML = `<div class="empty-state">⚠️ ${escapeHtml(err.message || "Failed to load.")} <br><button class="btn small" onclick="renderDashboard()">Retry</button></div>`;
  }
}

/* ============ OVERVIEW ============ */

async function renderOverview(stats) {
  const log = await getAuditLog();
  return `
    <div class="stat-cards">
      <div class="stat-card"><div class="num">${stats.totalDestinations}</div><div class="label">Destinations</div></div>
      <div class="stat-card"><div class="num">${stats.totalAttractions}</div><div class="label">Attractions</div></div>
      <div class="stat-card"><div class="num">${stats.pendingSubmissions}</div><div class="label">Pending review</div></div>
    </div>
    <div class="panel">
      <h2>Recent activity</h2>
      ${log.length ? `<div class="audit-list">${log.slice(0, 30).map((a) => `
        <div class="audit-item">
          <span class="t">${new Date(a.created_at).toLocaleString()}</span>
          <span>${escapeHtml(a.message)}</span>
        </div>
      `).join("")}</div>` : `<div class="empty-state"><div class="glyph">🗒️</div>No activity yet — changes you make will show up here.</div>`}
    </div>
  `;
}

/* ============ DESTINATIONS TAB ============ */

async function renderDestinationsTab(filterText) {
  const states = await getEffectiveStates();
  const q = (filterText || "").toLowerCase();
  const ids = Object.keys(states)
    .filter((id) => !q || states[id].name.toLowerCase().includes(q) || (states[id].region || "").toLowerCase().includes(q))
    .sort((a, b) => states[a].name.localeCompare(states[b].name));

  return `
    <div class="panel">
      <div class="toolbar">
        <input type="text" id="destSearch" placeholder="Search destinations…" value="${escapeHtml(filterText || "")}" />
        <button class="btn small" id="addDestBtn">+ Add destination</button>
      </div>
      ${ids.length ? `<div class="dest-list">${ids.map((id) => destRowHtml(id, states[id])).join("")}</div>`
        : `<div class="empty-state"><div class="glyph">🗺️</div>No destinations match your search.</div>`}
    </div>
  `;
}

function destRowHtml(id, s) {
  return `
    <div class="dest-row" data-id="${id}">
      <span class="swatch" style="background:${s.heroColor || '#16294A'}"></span>
      <div class="info">
        <div class="name">${escapeHtml(s.name)}</div>
        <div class="meta">${escapeHtml(s.capital || "—")} · ${escapeHtml(s.region || "—")} · ${(s.attractions || []).length} attractions</div>
      </div>
      <div class="actions">
        <button class="btn small secondary" data-edit-dest="${id}">Edit</button>
        <button class="btn small ghost" data-delete-dest="${id}">Delete</button>
      </div>
    </div>
  `;
}

/* ============ MODERATION TAB ============ */

async function renderModerationTab() {
  const all = await getSubmissions();
  all.sort((a, b) => new Date(b.submittedAt) - new Date(a.submittedAt));
  const list = all.filter((s) => s.status === moderationFilter);
  return `
    <div class="panel">
      <div class="toolbar">
        ${["pending", "approved", "rejected"].map((f) => `
          <button class="btn small ${moderationFilter === f ? "" : "ghost"}" data-mod-filter="${f}">
            ${f[0].toUpperCase() + f.slice(1)} (${all.filter((s) => s.status === f).length})
          </button>
        `).join("")}
      </div>
      ${list.length ? `<div class="dest-list">${list.map(submissionRowHtml).join("")}</div>`
        : `<div class="empty-state"><div class="glyph">📭</div>Nothing here right now.</div>`}
    </div>
  `;
}

function submissionRowHtml(s) {
  const destLabel = s.stateId ? (s.stateId) : (s.newStateName ? `New: ${s.newStateName}` : "Unspecified");
  return `
    <div class="dest-row" data-sub-id="${s.id}" style="align-items:flex-start;">
      <div class="info">
        <div class="name">${escapeHtml(s.name)} <span class="badge ${s.status}">${s.status}</span></div>
        <div class="meta">${escapeHtml(destLabel)} · ${escapeHtml(s.category || "Uncategorized")} · submitted by ${escapeHtml(s.submitterName || "Anonymous")} · ${new Date(s.submittedAt).toLocaleDateString()}</div>
        <div style="font-size:13px; color: var(--parchment-dim); margin-top:6px; max-width:60ch;">${escapeHtml(s.description || "")}</div>
        ${s.reviewNote ? `<div style="font-size:12px; color: var(--muted); margin-top:4px;">Note: ${escapeHtml(s.reviewNote)}</div>` : ""}
      </div>
      ${s.status === "pending" ? `
        <div class="actions">
          <button class="btn small" data-approve-sub="${s.id}">Approve</button>
          <button class="btn small ghost" data-reject-sub="${s.id}">Reject</button>
        </div>
      ` : ""}
    </div>
  `;
}

/* ============ WIRING FOR TAB CONTENT ============ */

function wireTabContent() {
  const destSearch = document.getElementById("destSearch");
  if (destSearch) {
    destSearch.addEventListener("input", async () => {
      document.getElementById("tabContent").innerHTML = await renderDestinationsTab(destSearch.value);
      wireTabContent();
      const el = document.getElementById("destSearch");
      el.focus();
      el.selectionStart = el.value.length;
    });
  }
  const addDestBtn = document.getElementById("addDestBtn");
  if (addDestBtn) addDestBtn.addEventListener("click", () => openDestModal(null));

  document.querySelectorAll("[data-edit-dest]").forEach((b) => b.addEventListener("click", () => openDestModal(b.dataset.editDest)));
  document.querySelectorAll("[data-delete-dest]").forEach((b) => b.addEventListener("click", async () => {
    const id = b.dataset.deleteDest;
    const s = await getEffectiveState(id).catch(() => null);
    if (confirm(`Delete "${s ? s.name : id}" and all its attractions? This cannot be undone.`)) {
      try {
        await deleteState(id);
        renderDashboard();
      } catch (err) {
        alert(err.message || "Failed to delete destination.");
      }
    }
  }));

  document.querySelectorAll("[data-mod-filter]").forEach((b) => b.addEventListener("click", async () => {
    moderationFilter = b.dataset.modFilter;
    document.getElementById("tabContent").innerHTML = await renderModerationTab();
    wireTabContent();
  }));
  document.querySelectorAll("[data-approve-sub]").forEach((b) => b.addEventListener("click", async () => {
    if (confirm("Approve this submission? It will be published as a verified attraction.")) {
      try {
        await approveSubmission(b.dataset.approveSub, "");
        renderDashboard();
        showToast("Submission approved");
      } catch (err) {
        alert(err.message || "Failed to approve submission.");
      }
    }
  }));
  document.querySelectorAll("[data-reject-sub]").forEach((b) => b.addEventListener("click", () => openReviewModal(b.dataset.rejectSub)));
}

/* ============ DESTINATION MODAL ============ */

function emptyStateTemplate() {
  return { id: null, name: "", capital: "", region: "North", language: [], heroImg: "", heroColor: "#16294A", description: "", attractions: [], food: [], festivals: [], bestTime: { months: "", reason: "" }, funFact: "", stats: {} };
}

async function openDestModal(id) {
  const state = id ? await getEffectiveState(id) : emptyStateTemplate();
  document.getElementById("destModal").innerHTML = destModalHtml(state, id);
  document.getElementById("destModalOverlay").classList.add("open");
  wireDestModal(id);
}

function destModalHtml(s, id) {
  const isNew = !id;
  return `
    <div class="modal-head">
      <h2>${isNew ? "Add destination" : `Edit ${escapeHtml(s.name)}`}</h2>
      <button class="modal-close" data-close-modal>×</button>
    </div>
    <form id="destForm">
      <div class="form-grid">
        <div class="field"><label class="field-label">Name</label><input type="text" id="f_name" value="${escapeHtml(s.name)}" required /></div>
        <div class="field"><label class="field-label">Capital</label><input type="text" id="f_capital" value="${escapeHtml(s.capital || "")}" /></div>
        <div class="field"><label class="field-label">Region</label>
          <select id="f_region">${REGION_OPTIONS.map((r) => `<option value="${r}" ${s.region === r ? "selected" : ""}>${r}</option>`).join("")}</select>
        </div>
        <div class="field"><label class="field-label">Languages (comma separated)</label><input type="text" id="f_language" value="${escapeHtml((s.language || []).join(", "))}" /></div>
        <div class="field"><label class="field-label">Accent color</label><input type="text" id="f_heroColor" value="${escapeHtml(s.heroColor || "#16294A")}" /></div>
        <div class="field"><label class="field-label">Hero image (URL or path, e.g. images/goa.jpg)</label><input type="text" id="f_heroImg" value="${escapeHtml(s.heroImg || "")}" /></div>
        <div class="field"><label class="field-label">Hero video (URL or path, e.g. videos/goa.mp4)</label><input type="text" id="f_heroVideo" value="${escapeHtml(s.heroVideo || "")}" /></div>
        <div class="field full"><label class="field-label">Description</label><textarea id="f_description">${escapeHtml(s.description || "")}</textarea></div>
        <div class="field"><label class="field-label">Best time — months</label><input type="text" id="f_bestTimeMonths" value="${escapeHtml((s.bestTime || {}).months || "")}" /></div>
        <div class="field"><label class="field-label">Best time — reason</label><input type="text" id="f_bestTimeReason" value="${escapeHtml((s.bestTime || {}).reason || "")}" /></div>
        <div class="field full"><label class="field-label">Fun fact</label><textarea id="f_funFact">${escapeHtml(s.funFact || "")}</textarea></div>
        <div class="field"><label class="field-label">Food (comma separated)</label><input type="text" id="f_food" value="${escapeHtml((s.food || []).join(", "))}" /></div>
        <div class="field"><label class="field-label">Festivals (comma separated)</label><input type="text" id="f_festivals" value="${escapeHtml((s.festivals || []).join(", "))}" /></div>
        <div class="field"><label class="field-label">Area</label><input type="text" id="f_statsArea" value="${escapeHtml((s.stats || {}).area || "")}" /></div>
        <div class="field"><label class="field-label">Population</label><input type="text" id="f_statsPopulation" value="${escapeHtml((s.stats || {}).population || "")}" /></div>
        <div class="field"><label class="field-label">Literacy</label><input type="text" id="f_statsLiteracy" value="${escapeHtml((s.stats || {}).literacy || "")}" /></div>
        <div class="field"><label class="field-label">Density</label><input type="text" id="f_statsDensity" value="${escapeHtml((s.stats || {}).density || "")}" /></div>
      </div>
      <div id="destFormError" class="form-error"></div>
      <button type="submit" class="btn">${isNew ? "Create destination" : "Save changes"}</button>
    </form>

    ${isNew ? "" : `
      <div class="sub-panel">
        <div style="display:flex; align-items:center; justify-content:space-between; margin-bottom:10px;">
          <strong style="font-family:var(--font-display); font-size:15.5px; color:var(--ink-night);">Attractions (${(s.attractions || []).length})</strong>
          <button class="btn small secondary" id="addAttrBtn">+ Add attraction</button>
        </div>
        <div class="attr-list">
          ${(s.attractions || []).length ? (s.attractions || []).map((a) => `
            <div class="attr-row">
              <span class="attr-name">${escapeHtml(a.name)} ${a.verified ? '<span class="badge verified">Verified</span>' : ""}</span>
              <span class="attr-cat">${escapeHtml(a.category || "")}</span>
              <button class="btn small secondary" data-edit-attr="${a.id}">Edit</button>
              <button class="btn small ghost" data-delete-attr="${a.id}">Delete</button>
            </div>
          `).join("") : `<div style="color:var(--muted); font-size:13px;">No attractions yet.</div>`}
        </div>
      </div>
    `}
  `;
}

function wireDestModal(id) {
  document.querySelectorAll("[data-close-modal]").forEach((b) => b.addEventListener("click", closeAllModals));
  document.getElementById("destForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const errBox = document.getElementById("destFormError");
    errBox.textContent = "";
    const stateObj = {
      id: id || undefined,
      name: document.getElementById("f_name").value.trim(),
      capital: document.getElementById("f_capital").value.trim(),
      region: document.getElementById("f_region").value,
      language: splitTags(document.getElementById("f_language").value),
      heroImg: document.getElementById("f_heroImg").value.trim(),
      heroVideo: document.getElementById("f_heroVideo").value.trim(),
      heroColor: document.getElementById("f_heroColor").value.trim() || "#16294A",
      description: document.getElementById("f_description").value.trim(),
      food: splitTags(document.getElementById("f_food").value),
      festivals: splitTags(document.getElementById("f_festivals").value),
      bestTime: { months: document.getElementById("f_bestTimeMonths").value.trim(), reason: document.getElementById("f_bestTimeReason").value.trim() },
      funFact: document.getElementById("f_funFact").value.trim(),
      stats: {
        area: document.getElementById("f_statsArea").value.trim(),
        population: document.getElementById("f_statsPopulation").value.trim(),
        literacy: document.getElementById("f_statsLiteracy").value.trim(),
        density: document.getElementById("f_statsDensity").value.trim(),
      },
    };
    try {
      const saved = await upsertState(stateObj);
      renderDashboard();
      openDestModal(saved.id); // reopen refreshed (now shows attractions section if it was new)
      showToast("Saved successfully");
    } catch (err) {
      errBox.textContent = err.message || "Failed to save destination.";
    }
  });

  const addAttrBtn = document.getElementById("addAttrBtn");
  if (addAttrBtn) addAttrBtn.addEventListener("click", () => openAttrModal(id, -1, null));
  document.querySelectorAll("[data-edit-attr]").forEach((b) => b.addEventListener("click", () => openAttrModal(id, parseInt(b.dataset.editAttr, 10), null)));
  document.querySelectorAll("[data-delete-attr]").forEach((b) => b.addEventListener("click", async () => {
    const attrId = parseInt(b.dataset.deleteAttr, 10);
    if (confirm("Delete this attraction?")) {
      try {
        await deleteAttraction(id, attrId);
        renderDashboard();
        openDestModal(id);
        showToast("Attraction deleted");
      } catch (err) {
        alert(err.message || "Failed to delete attraction.");
      }
    }
  }));
}

/* ============ ATTRACTION MODAL ============ */

async function openAttrModal(stateId, attrId) {
  const state = await getEffectiveState(stateId);
  const a = attrId === -1
    ? { name: "", description: "", story: "", img: "", category: CATEGORY_OPTIONS[0], categoryIcon: "", entryFee: "", timings: "" }
    : state.attractions.find((x) => x.id === attrId);

  document.getElementById("attrModal").innerHTML = `
    <div class="modal-head">
      <h2>${attrId === -1 ? "Add attraction" : `Edit ${escapeHtml(a.name)}`}</h2>
      <button class="modal-close" data-close-modal>×</button>
    </div>
    <form id="attrForm">
      <div class="form-grid">
        <div class="field full"><label class="field-label">Name</label><input type="text" id="a_name" value="${escapeHtml(a.name)}" required /></div>
        <div class="field"><label class="field-label">Category</label>
          <select id="a_category">${CATEGORY_OPTIONS.map((c) => `<option value="${c}" ${a.category === c ? "selected" : ""}>${c}</option>`).join("")}</select>
        </div>
        <div class="field"><label class="field-label">Image (URL or path, e.g. images/place.jpg)</label><input type="text" id="a_img" value="${escapeHtml(a.img || "")}" /></div>
        <div class="field full"><label class="field-label">Short description</label><textarea id="a_description">${escapeHtml(a.description || "")}</textarea></div>
        <div class="field full"><label class="field-label">Story / history</label><textarea id="a_story">${escapeHtml(a.story || "")}</textarea></div>
        <div class="field"><label class="field-label">Entry fee</label><input type="text" id="a_entryFee" value="${escapeHtml(a.entryFee || "")}" /></div>
        <div class="field"><label class="field-label">Timings</label><input type="text" id="a_timings" value="${escapeHtml(a.timings || "")}" /></div>
      </div>
      <div id="attrFormError" class="form-error"></div>
      <button type="submit" class="btn">${attrId === -1 ? "Add attraction" : "Save changes"}</button>
    </form>
  `;
  document.getElementById("attrModalOverlay").classList.add("open");
  document.querySelectorAll("[data-close-modal]").forEach((b) => b.addEventListener("click", closeAllModals));
  document.getElementById("attrForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const errBox = document.getElementById("attrFormError");
    errBox.textContent = "";
    const category = document.getElementById("a_category").value;
    const attrObj = {
      ...a,
      name: document.getElementById("a_name").value.trim(),
      category,
      categoryIcon: CATEGORY_ICONS[category] || "📍",
      img: document.getElementById("a_img").value.trim(),
      description: document.getElementById("a_description").value.trim(),
      story: document.getElementById("a_story").value.trim(),
      entryFee: document.getElementById("a_entryFee").value.trim(),
      timings: document.getElementById("a_timings").value.trim(),
    };
    try {
      await saveAttraction(stateId, attrId, attrObj);
      document.getElementById("attrModalOverlay").classList.remove("open");
      renderDashboard();
      openDestModal(stateId);
      showToast("Saved successfully");
    } catch (err) {
      errBox.textContent = err.message || "Failed to save attraction.";
    }
  });
}

/* ============ REVIEW (REJECT) MODAL ============ */

function openReviewModal(subId) {
  document.getElementById("reviewModal").innerHTML = `
    <div class="modal-head">
      <h2>Reject submission</h2>
      <button class="modal-close" data-close-modal>×</button>
    </div>
    <form id="reviewForm">
      <div class="field full" style="margin-bottom:14px;">
        <label class="field-label">Note to record (optional)</label>
        <textarea id="rejectNote" placeholder="e.g. duplicate of an existing attraction"></textarea>
      </div>
      <button type="submit" class="btn">Confirm reject</button>
    </form>
  `;
  document.getElementById("reviewModalOverlay").classList.add("open");
  document.querySelectorAll("[data-close-modal]").forEach((b) => b.addEventListener("click", closeAllModals));
  document.getElementById("reviewForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    try {
      await rejectSubmission(subId, document.getElementById("rejectNote").value.trim());
      document.getElementById("reviewModalOverlay").classList.remove("open");
      renderDashboard();
      showToast("Submission rejected");
    } catch (err) {
      alert(err.message || "Failed to reject submission.");
    }
  });
}

/* ============ HELPERS ============ */

function splitTags(str) {
  return str.split(",").map((s) => s.trim()).filter(Boolean);
}

function escapeHtml(str) {
  return String(str == null ? "" : str).replace(/[&<>"']/g, (m) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[m]));
}

document.addEventListener("DOMContentLoaded", boot);

/* ============ TOAST NOTIFICATIONS ============ */
function showToast(message, type = "success") {
  let el = document.getElementById("toast");
  if (!el) {
    el = document.createElement("div");
    el.id = "toast";
    document.body.appendChild(el);
  }
  el.textContent = message;
  el.className = `toast show ${type}`;
  clearTimeout(showToast._t);
  showToast._t = setTimeout(() => { el.className = "toast"; }, 2500);
}
