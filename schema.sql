-- TravelBharat CMS schema
-- Run once against a fresh Postgres database:
--   psql "$DATABASE_URL" -f schema.sql

CREATE EXTENSION IF NOT EXISTS pgcrypto; -- for gen_random_uuid()

CREATE TABLE IF NOT EXISTS admin_users (
  id            SERIAL PRIMARY KEY,
  username      TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  created_at    TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS destinations (
  id           TEXT PRIMARY KEY,          -- e.g. 'rj', 'kl'
  name         TEXT NOT NULL,
  capital      TEXT,
  region       TEXT,
  languages    JSONB DEFAULT '[]',
  hero_img     TEXT,
  hero_video   TEXT,
  hero_color   TEXT DEFAULT '#16294A',
  description  TEXT,
  food         JSONB DEFAULT '[]',
  festivals    JSONB DEFAULT '[]',
  best_time    JSONB DEFAULT '{}',        -- { months, reason }
  fun_fact     TEXT,
  stats        JSONB DEFAULT '{}',        -- { area, population, literacy, density }
  created_at   TIMESTAMPTZ DEFAULT now(),
  updated_at   TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS attractions (
  id             SERIAL PRIMARY KEY,
  destination_id TEXT REFERENCES destinations(id) ON DELETE CASCADE,
  name           TEXT NOT NULL,
  description    TEXT,
  story          TEXT,
  img            TEXT,
  category       TEXT,
  category_icon  TEXT,
  entry_fee      TEXT,
  timings        TEXT,
  verified       BOOLEAN DEFAULT false,
  source         TEXT DEFAULT 'admin',    -- 'admin' | 'community'
  submitted_by   TEXT,
  sort_order     INT DEFAULT 0,
  created_at     TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_attractions_destination ON attractions(destination_id);

CREATE TABLE IF NOT EXISTS submissions (
  id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  state_id       TEXT REFERENCES destinations(id) ON DELETE SET NULL,
  new_state_name TEXT,
  category       TEXT,
  name           TEXT NOT NULL,
  description    TEXT,
  img            TEXT,
  submitter_name TEXT,
  status         TEXT DEFAULT 'pending',  -- 'pending' | 'approved' | 'rejected'
  review_note    TEXT,
  submitted_at   TIMESTAMPTZ DEFAULT now(),
  reviewed_at    TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_submissions_status ON submissions(status);

CREATE TABLE IF NOT EXISTS audit_log (
  id             SERIAL PRIMARY KEY,
  action         TEXT NOT NULL,
  entity_type    TEXT,
  entity_id      TEXT,
  message        TEXT,
  admin_username TEXT,
  created_at     TIMESTAMPTZ DEFAULT now()
);
