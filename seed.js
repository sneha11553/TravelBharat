/* TravelBharat — seed.js
   Loads data.js's STATE_DATA into Postgres. Run once after schema.sql:
     npm run seed
   Safe to re-run — it truncates and reloads everything from data.js. */

const path = require("path");
const db = require("./db");

function loadStateData() {
  // data.js does `const STATE_DATA = {...}` with no module.exports, so we
  // read it in a sandboxed function scope rather than eval-ing arbitrary
  // regex-extracted text.
  const fs = require("fs");
  const code = fs.readFileSync(path.join(__dirname, "data.js"), "utf8");
  const wrapped = new Function(`${code}\nreturn STATE_DATA;`);
  return wrapped();
}

async function seed() {
  const STATE_DATA = loadStateData();
  console.log("Seeding", Object.keys(STATE_DATA).length, "destinations...");

  await db.query("TRUNCATE attractions, destinations RESTART IDENTITY CASCADE");

  for (const [id, state] of Object.entries(STATE_DATA)) {
    console.log("→", state.name);
    await db.query(
      `INSERT INTO destinations (id, name, capital, region, languages, hero_img, hero_video, hero_color, description, food, festivals, best_time, fun_fact, stats)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14)`,
      [
        id, state.name, state.capital || null, state.region || null,
        JSON.stringify(state.language || []), state.heroImg || null, state.heroVideo || null,
        state.heroColor || "#16294A", state.description || null,
        JSON.stringify(state.food || []), JSON.stringify(state.festivals || []),
        JSON.stringify(state.bestTime || {}), state.funFact || null, JSON.stringify(state.stats || {}),
      ]
    );

    if (Array.isArray(state.attractions)) {
      let order = 0;
      for (const attr of state.attractions) {
        await db.query(
          `INSERT INTO attractions (destination_id, name, description, story, img, category, category_icon, entry_fee, timings, verified, source, sort_order)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)`,
          [
            id, attr.name, attr.description || null, attr.story || null, attr.img || null,
            attr.category || null, attr.categoryIcon || null, attr.entryFee || null, attr.timings || null,
            true, "admin", order++,
          ]
        );
      }
    }
  }
  console.log("✅ Database seeded successfully!");
  await db.pool.end();
}

seed().catch((err) => {
  console.error("Seed error:", err.message);
  process.exit(1);
});
