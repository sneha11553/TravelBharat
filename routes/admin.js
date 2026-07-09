const express = require("express");
const db = require("../db");
const { requireAuth } = require("../middleware/auth");
const { fetchAllDestinations } = require("./destinations");

const router = express.Router();

router.use(requireAuth);

// GET /api/admin/stats
router.get("/stats", async (req, res) => {
  try {
    const [{ rows: destRows }, { rows: attrRows }, { rows: pendingRows }] = await Promise.all([
      db.query("SELECT COUNT(*)::int AS n FROM destinations"),
      db.query("SELECT COUNT(*)::int AS n FROM attractions"),
      db.query("SELECT COUNT(*)::int AS n FROM submissions WHERE status = 'pending'"),
    ]);
    res.json({
      totalDestinations: destRows[0].n,
      totalAttractions: attrRows[0].n,
      pendingSubmissions: pendingRows[0].n,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to load stats" });
  }
});

// GET /api/admin/audit
router.get("/audit", async (req, res) => {
  try {
    const { rows } = await db.query(
      "SELECT action, entity_type, entity_id, message, admin_username AS admin, created_at FROM audit_log ORDER BY created_at DESC LIMIT 200"
    );
    res.json(rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to load audit log" });
  }
});

// GET /api/admin/export — download a fresh data.js built from the live DB,
// in case you want to redeploy the public site as a static bundle again.
router.get("/export", async (req, res) => {
  try {
    const merged = await fetchAllDestinations();
    // Public data.js never needs internal attraction ids or moderation
    // metadata, so strip those before exporting.
    const clean = {};
    Object.entries(merged).forEach(([id, state]) => {
      clean[id] = {
        ...state,
        attractions: state.attractions.map(({ id: _id, verified, source, submittedBy, ...rest }) => rest),
      };
    });
    const text = `const STATE_DATA = \n${JSON.stringify(clean, null, 2)};\n`;
    res.setHeader("Content-Type", "text/javascript");
    res.setHeader("Content-Disposition", "attachment; filename=data.js");
    res.send(text);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to export data.js" });
  }
});

module.exports = router;
