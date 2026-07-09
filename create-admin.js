/* TravelBharat — create-admin.js
   Sets (or resets) the admin login. Run once after schema.sql, and again
   any time you want to change the password.

   Usage:
     node create-admin.js <password>                 (username defaults to "admin")
     node create-admin.js <username> <password>
*/

require("dotenv").config();
const bcrypt = require("bcryptjs");
const db = require("./db");

async function main() {
  const args = process.argv.slice(2);
  if (!args.length) {
    console.error("Usage: node create-admin.js [username] <password>");
    process.exit(1);
  }
  const [username, password] = args.length === 1 ? ["admin", args[0]] : args;

  if (!password || password.length < 8) {
    console.error("❌ Password must be at least 8 characters.");
    process.exit(1);
  }

  const hash = await bcrypt.hash(password, 12);
  await db.query(
    `INSERT INTO admin_users (username, password_hash) VALUES ($1, $2)
     ON CONFLICT (username) DO UPDATE SET password_hash = EXCLUDED.password_hash`,
    [username, hash]
  );
  console.log(`✅ Admin user "${username}" is set. You can log in at /admin.html.`);
  await db.pool.end();
}

main().catch((err) => {
  console.error("❌ Failed to create admin:", err.message);
  process.exit(1);
});
