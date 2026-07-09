const express = require("express");
const rateLimit = require("express-rate-limit");
const bcrypt = require("bcryptjs");
const db = require("../db");
const { signSession, setSessionCookie, clearSessionCookie, checkAuth } = require("../middleware/auth");

const router = express.Router();

// Slow down brute-forcing of the password: 10 attempts / 15 min / IP.
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Too many login attempts. Try again in a few minutes." },
});

router.post("/login", loginLimiter, async (req, res) => {
  const { username, password } = req.body || {};
  if (!password) return res.status(400).json({ error: "Password is required" });

  try {
    const { rows } = await db.query(
      "SELECT username, password_hash FROM admin_users WHERE username = $1",
      [username || "admin"]
    );
    const user = rows[0];
    // Always run bcrypt.compare even if user is missing, so response timing
    // doesn't leak whether the username exists.
    const ok = user
      ? await bcrypt.compare(password, user.password_hash)
      : await bcrypt.compare(password, "$2a$10$invalidsaltinvalidsaltinvalidsal.");

    if (!ok || !user) {
      return res.status(401).json({ error: "Incorrect password" });
    }

    const token = signSession(user.username);
    setSessionCookie(res, token);
    await db.query(
      "INSERT INTO audit_log (action, entity_type, message, admin_username) VALUES ($1,$2,$3,$4)",
      ["login", "session", "Admin signed in", user.username]
    );
    res.json({ ok: true, username: user.username });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Login failed" });
  }
});

router.post("/logout", async (req, res) => {
  const session = checkAuth(req);
  clearSessionCookie(res);
  if (session) {
    await db.query(
      "INSERT INTO audit_log (action, entity_type, message, admin_username) VALUES ($1,$2,$3,$4)",
      ["logout", "session", "Admin signed out", session.username]
    );
  }
  res.json({ ok: true });
});

router.get("/me", (req, res) => {
  const session = checkAuth(req);
  res.json({ authed: !!session, username: session ? session.username : null });
});

module.exports = router;
