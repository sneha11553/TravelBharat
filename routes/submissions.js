const express = require("express");
const rateLimit = require("express-rate-limit");
const db = require("../db");
const { requireAuth } = require("../middleware/auth");
const { fetchOneDestination, uniqueId, CATEGORY_ICONS, logAction } = require("./destinations");

const router = express.Router();

// Basic spam protection on the public suggestion form.
const submitLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Too many suggestions from this connection. Try again later." },
});

/* ---------------------------- PUBLIC ---------------------------- */

// POST /api/submissions — anyone can suggest a place
router.post("/", submitLimiter, async (req, res) => {
  try {
    const b = req.body || {};
    if (!b.name || !b.name.trim()) return res.status(400).json({ error: "Place name is required" });
    if (!b.description || !b.description.trim()) return res.status(400).json({ error: "Description is required" });

    const { rows } = await db.query(
      `INSERT INTO submissions (state_id, new_state_name, category, name, description, img, submitter_name)
       VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING id`,
      [
        b.stateId || null, b.newStateName || "", b.category || "Culture",
        b.name.trim(), b.description.trim(), b.img || "", b.submitterName || "",
      ]
    );
    res.status(201).json({ ok: true, id: rows[0].id });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to submit suggestion" });
  }
});

/* ----------------------------- ADMIN ----------------------------- */

// GET /api/submissions?status=pending|approved|rejected (defaults to all)
router.get("/", requireAuth, async (req, res) => {
  try {
    const { status } = req.query;
    const { rows } = status
      ? await db.query("SELECT * FROM submissions WHERE status = $1 ORDER BY submitted_at DESC", [status])
      : await db.query("SELECT * FROM submissions ORDER BY submitted_at DESC");
    res.json(rows.map(mapSubmission));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to load submissions" });
  }
});

router.post("/:id/approve", requireAuth, async (req, res) => {
  const client = db.pool;
  try {
    const { rows } = await db.query("SELECT * FROM submissions WHERE id = $1", [req.params.id]);
    const sub = rows[0];
    if (!sub) return res.status(404).json({ error: "Submission not found" });
    if (sub.status !== "pending") return res.status(409).json({ error: "Already reviewed" });

    let stateId = sub.state_id;
    if (!stateId || !(await fetchOneDestination(stateId))) {
      stateId = await uniqueId(sub.new_state_name || sub.name);
      await db.query(
        `INSERT INTO destinations (id, name, region) VALUES ($1,$2,$3)`,
        [stateId, sub.new_state_name || "Untitled destination", "Other"]
      );
    }

    await db.query(
      `INSERT INTO attractions (destination_id, name, description, img, category, category_icon, entry_fee, timings, verified, source, submitted_by)
       VALUES ($1,$2,$3,$4,$5,$6,'—','—',true,'community',$7)`,
      [
        stateId, sub.name, sub.description, sub.img || "",
        sub.category || "Culture", CATEGORY_ICONS[sub.category] || "📍", sub.submitter_name || "Anonymous",
      ]
    );

    const note = (req.body && req.body.reviewNote) || "";
    await db.query(
      "UPDATE submissions SET status='approved', review_note=$1, reviewed_at=now() WHERE id = $2",
      [note, req.params.id]
    );
    await logAction("approve_submission", "submission", req.params.id, `Approved submission "${sub.name}"`, req.admin.username);
    res.json({ ok: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to approve submission" });
  }
});

router.post("/:id/reject", requireAuth, async (req, res) => {
  try {
    const note = (req.body && req.body.reviewNote) || "";
    const { rows } = await db.query(
      "UPDATE submissions SET status='rejected', review_note=$1, reviewed_at=now() WHERE id = $2 AND status='pending' RETURNING name",
      [note, req.params.id]
    );
    if (!rows[0]) return res.status(404).json({ error: "Submission not found or already reviewed" });
    await logAction("reject_submission", "submission", req.params.id, `Rejected submission "${rows[0].name}"${note ? ` — ${note}` : ""}`, req.admin.username);
    res.json({ ok: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to reject submission" });
  }
});

function mapSubmission(row) {
  return {
    id: row.id,
    stateId: row.state_id,
    newStateName: row.new_state_name || "",
    category: row.category || "",
    name: row.name,
    description: row.description || "",
    img: row.img || "",
    submitterName: row.submitter_name || "",
    status: row.status,
    reviewNote: row.review_note || "",
    submittedAt: row.submitted_at,
    reviewedAt: row.reviewed_at,
  };
}

module.exports = router;
