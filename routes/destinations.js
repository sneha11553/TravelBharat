const express = require("express");
const db = require("../db");
const { requireAuth } = require("../middleware/auth");

const router = express.Router();

const CATEGORY_ICONS = {
  Heritage: "🏛️", Nature: "🌿", Adventure: "🧗", Beach: "🏖️", Wildlife: "🐅",
  Spiritual: "🛕", "Hill Station": "⛰️", Food: "🍛", Culture: "🎭", Urban: "🏙️",
};

/* ---------- row -> API shape (matches the old STATE_DATA / data.js keys) ---------- */

function mapAttraction(row) {
  return {
    id: row.id,
    name: row.name,
    description: row.description || "",
    story: row.story || "",
    img: row.img || "",
    category: row.category || "Culture",
    categoryIcon: row.category_icon || CATEGORY_ICONS[row.category] || "📍",
    entryFee: row.entry_fee || "",
    timings: row.timings || "",
    verified: row.verified,
    source: row.source,
    submittedBy: row.submitted_by || "",
  };
}

function mapDestination(destRow, attractionRows) {
  return {
    id: destRow.id,
    name: destRow.name,
    capital: destRow.capital || "",
    region: destRow.region || "",
    language: destRow.languages || [],
    heroImg: destRow.hero_img || "",
    heroVideo: destRow.hero_video || "",
    heroColor: destRow.hero_color || "#16294A",
    description: destRow.description || "",
    attractions: attractionRows.map(mapAttraction),
    food: destRow.food || [],
    festivals: destRow.festivals || [],
    bestTime: destRow.best_time || { months: "", reason: "" },
    funFact: destRow.fun_fact || "",
    stats: destRow.stats || {},
  };
}

async function fetchAllDestinations() {
  const { rows: dests } = await db.query("SELECT * FROM destinations ORDER BY name");
  const { rows: attrs } = await db.query("SELECT * FROM attractions ORDER BY destination_id, sort_order, id");
  const byDest = {};
  attrs.forEach((a) => {
    (byDest[a.destination_id] = byDest[a.destination_id] || []).push(a);
  });
  const out = {};
  dests.forEach((d) => {
    out[d.id] = mapDestination(d, byDest[d.id] || []);
  });
  return out;
}

async function fetchOneDestination(id) {
  const { rows: dests } = await db.query("SELECT * FROM destinations WHERE id = $1", [id]);
  if (!dests[0]) return null;
  const { rows: attrs } = await db.query(
    "SELECT * FROM attractions WHERE destination_id = $1 ORDER BY sort_order, id",
    [id]
  );
  return mapDestination(dests[0], attrs);
}

async function logAction(action, entityType, entityId, message, adminUsername) {
  await db.query(
    "INSERT INTO audit_log (action, entity_type, entity_id, message, admin_username) VALUES ($1,$2,$3,$4,$5)",
    [action, entityType, entityId, message, adminUsername]
  );
}

function slugify(name) {
  return (
    (name || "")
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-|-$)/g, "")
      .slice(0, 24) || "state"
  );
}

async function uniqueId(name) {
  const base = slugify(name);
  let id = base;
  let n = 1;
  // eslint-disable-next-line no-await-in-loop
  while ((await db.query("SELECT 1 FROM destinations WHERE id = $1", [id])).rows.length) {
    id = `${base}-${n++}`;
  }
  return id;
}

/* ---------------------------- PUBLIC ROUTES ---------------------------- */

// GET /api/destinations — the whole atlas, same shape data.js used to hardcode
router.get("/", async (req, res) => {
  try {
    res.json(await fetchAllDestinations());
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to load destinations" });
  }
});

// GET /api/destinations/:id
router.get("/:id", async (req, res) => {
  try {
    const state = await fetchOneDestination(req.params.id);
    if (!state) return res.status(404).json({ error: "Not found" });
    res.json(state);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to load destination" });
  }
});

/* ----------------------------- ADMIN ROUTES ----------------------------- */
/* Everything below requires a valid admin session cookie. */

// POST /api/destinations — create a new destination
router.post("/", requireAuth, async (req, res) => {
  try {
    const b = req.body || {};
    if (!b.name || !b.name.trim()) return res.status(400).json({ error: "Name is required" });
    const id = b.id && b.id.trim() ? b.id.trim() : await uniqueId(b.name);

    await db.query(
      `INSERT INTO destinations (id, name, capital, region, languages, hero_img, hero_video, hero_color, description, food, festivals, best_time, fun_fact, stats)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14)`,
      [
        id, b.name.trim(), b.capital || "", b.region || "",
        JSON.stringify(b.language || []), b.heroImg || "", b.heroVideo || "",
        b.heroColor || "#16294A", b.description || "",
        JSON.stringify(b.food || []), JSON.stringify(b.festivals || []),
        JSON.stringify(b.bestTime || { months: "", reason: "" }), b.funFact || "",
        JSON.stringify(b.stats || {}),
      ]
    );
    await logAction("create_destination", "destination", id, `Added destination "${b.name}"`, req.admin.username);
    res.status(201).json(await fetchOneDestination(id));
  } catch (err) {
    console.error(err);
    if (err.code === "23505") return res.status(409).json({ error: "A destination with that ID already exists" });
    res.status(500).json({ error: "Failed to create destination" });
  }
});

// PUT /api/destinations/:id — full update of a destination's own fields
// (does not touch its attractions — use the attraction routes for those)
router.put("/:id", requireAuth, async (req, res) => {
  try {
    const b = req.body || {};
    const { rows } = await db.query(
      `UPDATE destinations SET
         name = $1, capital = $2, region = $3, languages = $4, hero_img = $5,
         hero_video = $6, hero_color = $7, description = $8, food = $9,
         festivals = $10, best_time = $11, fun_fact = $12, stats = $13,
         updated_at = now()
       WHERE id = $14 RETURNING id`,
      [
        b.name, b.capital || "", b.region || "", JSON.stringify(b.language || []),
        b.heroImg || "", b.heroVideo || "", b.heroColor || "#16294A", b.description || "",
        JSON.stringify(b.food || []), JSON.stringify(b.festivals || []),
        JSON.stringify(b.bestTime || { months: "", reason: "" }), b.funFact || "",
        JSON.stringify(b.stats || {}), req.params.id,
      ]
    );
    if (!rows[0]) return res.status(404).json({ error: "Not found" });
    await logAction("update_destination", "destination", req.params.id, `Updated destination "${b.name}"`, req.admin.username);
    res.json(await fetchOneDestination(req.params.id));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to update destination" });
  }
});

// DELETE /api/destinations/:id
router.delete("/:id", requireAuth, async (req, res) => {
  try {
    const { rows } = await db.query("DELETE FROM destinations WHERE id = $1 RETURNING name", [req.params.id]);
    if (!rows[0]) return res.status(404).json({ error: "Not found" });
    await logAction("delete_destination", "destination", req.params.id, `Deleted destination "${rows[0].name}"`, req.admin.username);
    res.json({ ok: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to delete destination" });
  }
});

// POST /api/destinations/:id/attractions — add an attraction
router.post("/:id/attractions", requireAuth, async (req, res) => {
  try {
    const a = req.body || {};
    if (!a.name || !a.name.trim()) return res.status(400).json({ error: "Name is required" });
    const dest = await fetchOneDestination(req.params.id);
    if (!dest) return res.status(404).json({ error: "Destination not found" });

    const { rows } = await db.query(
      `INSERT INTO attractions (destination_id, name, description, story, img, category, category_icon, entry_fee, timings, verified, source, submitted_by, sort_order)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,
         (SELECT COALESCE(MAX(sort_order),0)+1 FROM attractions WHERE destination_id=$1))
       RETURNING id`,
      [
        req.params.id, a.name.trim(), a.description || "", a.story || "", a.img || "",
        a.category || "Culture", a.categoryIcon || CATEGORY_ICONS[a.category] || "📍",
        a.entryFee || "", a.timings || "", !!a.verified, a.source || "admin", a.submittedBy || "",
      ]
    );
    await logAction("create_attraction", "attraction", String(rows[0].id), `Added attraction "${a.name}" in ${dest.name}`, req.admin.username);
    res.status(201).json(await fetchOneDestination(req.params.id));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to add attraction" });
  }
});

// PUT /api/destinations/:id/attractions/:attrId — update an attraction
router.put("/:id/attractions/:attrId", requireAuth, async (req, res) => {
  try {
    const a = req.body || {};
    const { rows } = await db.query(
      `UPDATE attractions SET
         name=$1, description=$2, story=$3, img=$4, category=$5, category_icon=$6,
         entry_fee=$7, timings=$8
       WHERE id = $9 AND destination_id = $10 RETURNING id`,
      [
        a.name, a.description || "", a.story || "", a.img || "", a.category || "Culture",
        a.categoryIcon || CATEGORY_ICONS[a.category] || "📍", a.entryFee || "", a.timings || "",
        req.params.attrId, req.params.id,
      ]
    );
    if (!rows[0]) return res.status(404).json({ error: "Attraction not found" });
    await logAction("update_attraction", "attraction", req.params.attrId, `Updated attraction "${a.name}"`, req.admin.username);
    res.json(await fetchOneDestination(req.params.id));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to update attraction" });
  }
});

// DELETE /api/destinations/:id/attractions/:attrId
router.delete("/:id/attractions/:attrId", requireAuth, async (req, res) => {
  try {
    const { rows } = await db.query(
      "DELETE FROM attractions WHERE id = $1 AND destination_id = $2 RETURNING name",
      [req.params.attrId, req.params.id]
    );
    if (!rows[0]) return res.status(404).json({ error: "Attraction not found" });
    await logAction("delete_attraction", "attraction", req.params.attrId, `Removed attraction "${rows[0].name}"`, req.admin.username);
    res.json(await fetchOneDestination(req.params.id));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to delete attraction" });
  }
});

module.exports = { router, fetchAllDestinations, fetchOneDestination, uniqueId, CATEGORY_ICONS, logAction };
