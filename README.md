<div align="center">

# 🇮🇳 TravelBharat

### *Discover India, One State at a Time*

A full-stack, database-backed travel discovery platform showcasing every Indian state and union territory — built with Node.js, Express, and PostgreSQL.

[![Node.js](https://img.shields.io/badge/Node.js-Express-339933?style=flat-square&logo=node.js&logoColor=white)](https://nodejs.org/)
[![PostgreSQL](https://img.shields.io/badge/Database-PostgreSQL-4169E1?style=flat-square&logo=postgresql&logoColor=white)](https://www.postgresql.org/)
[![Neon](https://img.shields.io/badge/Hosted%20on-Neon-00E599?style=flat-square)](https://neon.tech/)
[![Render](https://img.shields.io/badge/Deployed%20on-Render-46E3B7?style=flat-square&logo=render&logoColor=white)](https://render.com/)
[![License](https://img.shields.io/badge/License-MIT-yellow?style=flat-square)](#license)

[🌐 Live Demo](https://travelbharat-79fz.onrender.com) · [🛠 Admin Panel](https://travelbharat-79fz.onrender.com/admin.html) · [📋 Report a Bug](../../issues)

</div>

<br>

## ✨ Overview

**TravelBharat** is a multi-state travel discovery platform that lets users explore tourist destinations across every state and union territory in India — complete with hero videos, top attractions, local food, festivals, and travel tips.

What started as a static front-end demo was rebuilt into a complete full-stack application: a **PostgreSQL database** replaced hardcoded data, a **REST API** now serves everything live, and a secure **admin dashboard** lets content be managed without ever touching code.

<br>

## 🧭 Table of Contents

- [Features](#-features)
- [Tech Stack](#-tech-stack)
- [Architecture](#-architecture)
- [Project Structure](#-project-structure)
- [Getting Started](#-getting-started)
- [Environment Variables](#-environment-variables)
- [Database Schema](#-database-schema)
- [API Reference](#-api-reference)
- [Deployment](#-deployment)
- [Screenshots](#-screenshots)
- [License](#-license)

<br>

## 🚀 Features

### For Visitors
- 🗺️ **Interactive map & list view** of all Indian states, with search and region filters
- 🎬 **Rich state pages** — hero video, capital, languages, food, festivals, best time to visit
- 📍 **Attraction detail pages** with photo galleries, entry fees, and timings
- 🧳 **Itinerary planner** for building multi-state trips
- 💡 **Community submissions** — suggest a new destination or attraction for review

### For Admins
- 🔐 **Secure authentication** — bcrypt-hashed passwords, signed JWT sessions in httpOnly cookies, rate-limited login
- 📊 **Live dashboard** — destination/attraction counts, pending submissions, full audit log
- ✏️ **Full CRUD** on destinations & attractions — no code changes required
- ✅ **Moderation queue** — approve or reject public submissions with optional notes
- 🔔 **Toast notifications** confirming every save, delete, approval, and rejection

<br>

## 🛠 Tech Stack

| Layer | Technology |
|---|---|
| **Frontend** | HTML5 · CSS3 · Vanilla JavaScript |
| **Backend** | Node.js · Express.js |
| **Database** | PostgreSQL (hosted on [Neon](https://neon.tech)) |
| **Auth** | bcrypt · JWT · httpOnly cookies |
| **Security** | express-rate-limit on auth endpoints |
| **Media** | ffmpeg-compressed video/image assets |
| **Hosting** | [Render](https://render.com) (web service) |

<br>

## 🏗 Architecture

```
  PRESENTATION                  APPLICATION                    DATA
 ───────────────              ─────────────────              ────────────
  index.html                   Express routes                 PostgreSQL (Neon)
  admin.html          ──▶      /api/auth               ──▶    destinations
  attraction.html      ◀──      /api/destinations         ◀──   attractions
  ...static assets              /api/submissions                admin_users
                                 /api/admin                      submissions
                                                                  audit_log
```

Public pages fetch live data straight from the API — no hardcoded files — so any change made in the admin panel is reflected on the site instantly.

<br>

## 📁 Project Structure

```
TravelBharat/
├── server.js              # Express app entry point
├── db.js                  # PostgreSQL connection pool
├── schema.sql             # Database schema
├── seed.js                # Seeds initial destination data
├── create-admin.js        # CLI script to create/reset the admin user
├── data-loader.js         # Fetches live destination data for the public site
│
├── routes/
│   ├── auth.js             # Login / logout / session check
│   ├── destinations.js     # Destinations & attractions CRUD
│   ├── submissions.js      # Public submission handling
│   └── admin.js            # Admin-only utility routes
│
├── middleware/
│   └── auth.js              # Session verification middleware
│
├── admin.html / admin.js / admin-ui.js   # Admin dashboard
├── index.html / script.js                # Public homepage & map
├── attraction.html                       # Attraction detail page
├── itinerary.html / itinerary.js         # Trip planner
├── suggest.html / suggest.js             # Public submission form
│
├── images/                # Destination & attraction photos
├── videos/                # State hero videos
└── styles.css              # Global styles
```

<br>

## ⚡ Getting Started

### Prerequisites
- Node.js (v18+)
- A PostgreSQL database (e.g. a free [Neon](https://neon.tech) instance)

### Installation

```bash
# 1. Clone the repository
git clone https://github.com/sneha11553/TravelBharat.git
cd TravelBharat

# 2. Install dependencies
npm install

# 3. Configure environment variables
cp .env.example .env
# then fill in DATABASE_URL, JWT_SECRET, etc. — see below

# 4. Set up the database
#    Run schema.sql against your Postgres instance (via psql or your DB's SQL editor)
node seed.js

# 5. Create your admin login
node create-admin.js admin <your-password>

# 6. Start the server
node server.js
```

The app will be running at **http://localhost:3000**.

<br>

## 🔑 Environment Variables

Create a `.env` file in the project root:

| Variable | Description |
|---|---|
| `DATABASE_URL` | Your PostgreSQL connection string |
| `PGSSL` | `true` for hosted Postgres (e.g. Neon), `false` for local |
| `JWT_SECRET` | A long, random string used to sign session tokens |
| `PORT` | Port the server listens on (default `3000`) |
| `CORS_ORIGIN` | Comma-separated list of allowed origins |

> ⚠️ Never commit your `.env` file — it's excluded via `.gitignore`.

<br>

## 🗄 Database Schema

| Table | Purpose |
|---|---|
| `destinations` | One row per state/UT — name, capital, region, media, description, etc. |
| `attractions` | One row per point of interest, linked to a destination |
| `admin_users` | Admin usernames and bcrypt password hashes |
| `submissions` | Public-submitted content awaiting moderation |
| `audit_log` | Record of every admin action, with timestamps |

<br>

## 📡 API Reference

| Method | Endpoint | Description | Auth |
|---|---|---|---|
| `GET` | `/api/destinations` | Get all destinations | Public |
| `GET` | `/api/destinations/:id` | Get one destination | Public |
| `POST` | `/api/destinations` | Create a destination | 🔒 Admin |
| `PUT` | `/api/destinations/:id` | Update a destination | 🔒 Admin |
| `DELETE` | `/api/destinations/:id` | Delete a destination | 🔒 Admin |
| `POST` | `/api/destinations/:id/attractions` | Add an attraction | 🔒 Admin |
| `PUT` | `/api/destinations/:id/attractions/:attrId` | Update an attraction | 🔒 Admin |
| `DELETE` | `/api/destinations/:id/attractions/:attrId` | Delete an attraction | 🔒 Admin |
| `POST` | `/api/auth/login` | Admin login | Public |
| `POST` | `/api/auth/logout` | Admin logout | 🔒 Admin |
| `GET` | `/api/auth/me` | Check current session | Public |

<br>

## ☁️ Deployment

| Service | Role |
|---|---|
| **[Neon](https://neon.tech)** | Serverless PostgreSQL database |
| **[Render](https://render.com)** | Node.js web service hosting |
| **GitHub** | Source control & CI trigger for Render |

Build command: `npm install` · Start command: `node server.js`
Environment variables are configured directly in the Render dashboard, never committed to source control.

<br>

## 📸 Screenshots

> _Add screenshots of the homepage, a state detail page, and the admin dashboard here._

<br>

## 📄 License

This project was built as part of a Unified Mentor submission. All rights reserved by the author unless otherwise specified.

<br>

<div align="center">

Made with ❤️ and a lot of debugging by **Sneha**

</div>
