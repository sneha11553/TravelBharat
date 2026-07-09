/* TravelBharat — suggest.js
   Public "suggest a place" form. Posts straight to the backend's
   /api/submissions endpoint, where it lands in the moderation queue that
   admin.html reads from the same database. */

const CATEGORY_OPTIONS = ["Heritage", "Nature", "Adventure", "Beach", "Wildlife", "Spiritual", "Hill Station", "Food", "Culture", "Urban"];

async function fetchDestinations() {
  const res = await fetch("/api/destinations");
  if (!res.ok) throw new Error("Failed to load destinations");
  return res.json();
}

async function populateStateSelect() {
  const sel = document.getElementById("stateSelect");
  try {
    const states = await fetchDestinations();
    const ids = Object.keys(states).sort((a, b) => states[a].name.localeCompare(states[b].name));
    sel.innerHTML = `<option value="">— Not listed / new —</option>` + ids.map((id) => `<option value="${id}">${states[id].name}</option>`).join("");
  } catch {
    sel.innerHTML = `<option value="">— Not listed / new —</option>`;
  }
  sel.addEventListener("change", () => {
    document.getElementById("newStateField").style.display = sel.value ? "none" : "block";
  });
}

function populateCategorySelect() {
  const sel = document.getElementById("categorySelect");
  sel.innerHTML = CATEGORY_OPTIONS.map((c) => `<option value="${c}">${c}</option>`).join("");
}

function wireForm() {
  const form = document.getElementById("suggestForm");
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const submitBtn = form.querySelector('button[type="submit"]');
    const stateId = document.getElementById("stateSelect").value;
    const submission = {
      stateId: stateId || null,
      newStateName: stateId ? "" : document.getElementById("newStateName").value.trim(),
      category: document.getElementById("categorySelect").value,
      name: document.getElementById("placeName").value.trim(),
      description: document.getElementById("placeDescription").value.trim(),
      img: document.getElementById("imgUrl").value.trim(),
      submitterName: document.getElementById("submitterName").value.trim(),
    };

    submitBtn.disabled = true;
    try {
      const res = await fetch("/api/submissions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(submission),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body.error || "Something went wrong. Please try again.");

      form.style.display = "none";
      document.getElementById("successMsg").style.display = "block";
    } catch (err) {
      alert(err.message || "Something went wrong. Please try again.");
    } finally {
      submitBtn.disabled = false;
    }
  });
}

document.addEventListener("DOMContentLoaded", () => {
  populateStateSelect();
  populateCategorySelect();
  wireForm();
});
