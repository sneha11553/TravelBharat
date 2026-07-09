/* TravelBharat — server.js
   Real backend for the CMS: Postgres-backed destinations/attractions,
   community submissions, and JWT-cookie admin auth.

   Run `npm run seed` once against a fresh DB (after `psql -f schema.sql`)
   to load data.js into Postgres, and `npm run create-admin` to set the
   admin password, then `npm start`. See .env.example for required config.
*/

require("dotenv").config();
const express = require("express");
const cors = require("cors");
const cookieParser = require("cookie-parser");
const path = require("path");

const authRoutes = require("./routes/auth");
const destinationRoutes = require("./routes/destinations").router;
const submissionRoutes = require("./routes/submissions");
const adminRoutes = require("./routes/admin");

const app = express();

const allowedOrigins = (process.env.CORS_ORIGIN || "").split(",").map((s) => s.trim()).filter(Boolean);

app.use(
  cors({
    origin: allowedOrigins.length ? allowedOrigins : true,
    credentials: true,
  })
);
app.use(express.json({ limit: "2mb" }));
app.use(cookieParser());

// Serve the static site itself (index.html, script.js, data.js, images,
// admin.html, etc.) — this file lives at the project root right next to
// them, so the whole site + API runs off one `node server.js` process.
// (dotfiles like .env are not served by express.static by default.)
app.use(express.static(__dirname));

app.use("/api/auth", authRoutes);
app.use("/api/destinations", destinationRoutes);
app.use("/api/submissions", submissionRoutes);
app.use("/api/admin", adminRoutes);

app.get("/api/health", (req, res) => res.json({ ok: true }));

// Fallback 404 for unknown API routes (keep this after all /api routes)
app.use("/api", (req, res) => res.status(404).json({ error: "Not found" }));

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`TravelBharat backend listening on http://localhost:${PORT}`);
});
