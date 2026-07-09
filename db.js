/* TravelBharat — db.js
   Single shared Postgres connection pool. Everything else (server.js,
   seed.js, create-admin.js) requires this file instead of creating its
   own client. */

require("dotenv").config();
const { Pool } = require("pg");

if (!process.env.DATABASE_URL) {
  console.error(
    "❌ DATABASE_URL is not set. Copy .env.example to .env and fill it in."
  );
  process.exit(1);
}

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  // Most hosted Postgres providers (Render, Railway, Supabase, RDS, etc.)
  // require SSL. Set PGSSL=false in .env for a local Postgres instance
  // that doesn't have SSL configured.
  ssl:
    process.env.PGSSL === "false"
      ? false
      : { rejectUnauthorized: false },
});

pool.on("error", (err) => {
  console.error("Unexpected Postgres pool error:", err);
});

module.exports = {
  query: (text, params) => pool.query(text, params),
  pool,
};
