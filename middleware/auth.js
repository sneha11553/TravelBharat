/* TravelBharat — middleware/auth.js
   Protects /api/admin/* routes. The login endpoint sets an httpOnly,
   signed JWT in a cookie; every admin route checks it here. */

const jwt = require("jsonwebtoken");

const COOKIE_NAME = "tb_session";
const SESSION_TTL_SECONDS = 45 * 60; // 45 minutes, matches the old front-end demo

function signSession(username) {
  return jwt.sign({ username }, process.env.JWT_SECRET, {
    expiresIn: SESSION_TTL_SECONDS,
  });
}

function setSessionCookie(res, token) {
  res.cookie(COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    maxAge: SESSION_TTL_SECONDS * 1000,
  });
}

function clearSessionCookie(res) {
  res.clearCookie(COOKIE_NAME);
}

function requireAuth(req, res, next) {
  const token = req.cookies && req.cookies[COOKIE_NAME];
  if (!token) return res.status(401).json({ error: "Not authenticated" });
  try {
    req.admin = jwt.verify(token, process.env.JWT_SECRET);
    next();
  } catch {
    return res.status(401).json({ error: "Session expired, please log in again" });
  }
}

// Non-throwing check, used by GET /api/auth/me
function checkAuth(req) {
  const token = req.cookies && req.cookies[COOKIE_NAME];
  if (!token) return null;
  try {
    return jwt.verify(token, process.env.JWT_SECRET);
  } catch {
    return null;
  }
}

module.exports = {
  COOKIE_NAME,
  signSession,
  setSessionCookie,
  clearSessionCookie,
  requireAuth,
  checkAuth,
};
