# ShareSphere

**Turning surplus into support.**

ShareSphere is a full-stack surplus-food redistribution platform connecting restaurants, bakeries, shops and individuals with verified NGOs, shelters and community kitchens. It includes public donation discovery, role-based dashboards, request and pickup coordination, notifications, maps, impact analytics and an admin verification workflow.

## Stack

- **Frontend:** React 19, Vite, React Router, Chart.js, Leaflet / OpenStreetMap, Lucide icons
- **Backend:** Flask 3, REST API, signed bearer tokens, Werkzeug password hashing
- **Database:** MySQL 8 (mysql-connector-python with connection pooling)
- **Environment:** python-dotenv `.env` configuration

## Requirements

- Python 3.10+ (tested with 3.14)
- MySQL 8 server running locally (or accessible at the configured host)
- Node.js 20+ and npm

Python packages:

```bash
python -m pip install -r backend/requirements.txt
```

Frontend packages:

```bash
cd frontend
npm install
```

## Configuration

Copy/adjust `backend/.env.example` to the project root `.env` (a populated local `.env` is included in this demo environment, and is gitignored). Secrets are never hardcoded in application code.

| Variable | Description |
| --- | --- |
| `SECRET_KEY` | Token signing secret |
| `DB_HOST`, `DB_PORT`, `DB_NAME` | MySQL connection |
| `DB_USER`, `DB_PASSWORD` | Application database account (created by setup) |
| `MYSQL_ROOT_USER`, `MYSQL_ROOT_PASSWORD` | Local admin credentials used only by `setup_db.py` |
| `UPLOAD_FOLDER` | Validated image upload directory |
| `CORS_ORIGIN` | Comma-separated allowed dev origins |

For a production deployment, generate a strong `SECRET_KEY`, use a dedicated database user with least privilege, serve over HTTPS and replace the demo password-reset flow with a real email provider.

## Database setup

The setup script creates the database, application user, tables and labelled demo data. It is safe to re-run: schema updates are applied and existing demo data is preserved.

```bash
python -m backend.setup_db
```

To reset everything to the original demo state, drop the database first:

```bash
python -c "import mysql.connector as m; c=m.connect(host='127.0.0.1',user='root',password=''); c.cursor().execute('DROP DATABASE IF EXISTS sharesphere'); c.close()"
python -m backend.setup_db
```

### Demo accounts

| Role | Email | Password |
| --- | --- | --- |
| Donor | `donor@sharesphere.test` | `Demo123!` |
| Donor (market) | `market@sharesphere.test` | `Demo123!` |
| Recipient (verified) | `recipient@sharesphere.test` | `Demo123!` |
| Recipient (pending verification) | `pending@sharesphere.test` | `Demo123!` |
| Administrator | `admin@sharesphere.test` | `Admin123!` |

Demo donations, organizations and locations are flagged in the database and labelled in the interface. They are illustrative data, not real offers.

## Running locally

Terminal 1 — Flask API (and built frontend, if present):

```bash
python -m flask --app backend.app run --port 5000 --debug
```

Terminal 2 — Vite dev server:

```bash
cd frontend
npm run dev
```

Open `http://localhost:5173`. Vite proxies `/api` and `/uploads` to Flask. Alternatively, build the frontend (`npm run build`) and open `http://localhost:5000`, where Flask serves the production bundle.

## Tests and verification

Two browser smoke suites use Playwright Core with a locally installed Chrome. They exercise real UI interactions against the running application.

```bash
cd frontend
npm run build
node scripts/smoke.mjs      # all public and dashboard pages, responsive overflow, console errors
node scripts/workflow.mjs   # register, list, request, accept, schedule, complete, verify
```

Python syntax check:

```bash
python -m compileall -q backend
```

## Project structure

```
sharesphere/
├── .env
├── backend/
│   ├── app.py                 Flask app, blueprint registration, static SPA hosting
│   ├── config.py              Environment configuration
│   ├── db.py                  Connection pool, transactions, JSON serialisation
│   ├── schema.sql             Tables, foreign keys, indexes, constraints
│   ├── setup_db.py            Database creation and labelled demo seed
│   ├── routes/                auth, donations, requests, pickups, notifications, impact, admin
│   ├── services/              auth, validation, uploads, notifications, matching
│   └── uploads/               Validated user uploads
└── frontend/
    ├── public/images/         Local food/community photography
    ├── src/components/        Layout, charts, maps, cards, UI states
    ├── src/context/           Auth, notifications and toast state
    ├── src/pages/             Public pages and role dashboards
    └── scripts/               Browser smoke and workflow checks
```

## Key implementation notes

- **Authorization:** bearer tokens are signed with `SECRET_KEY`; every protected API route verifies identity, account status and role. Donors can only manage their own donations; recipients can only manage their own requests; admin routes are admin-only.
- **Quantity safety:** accepting a request locks the donation row with `SELECT ... FOR UPDATE`, re-checks remaining quantity inside the transaction, decrements it and marks the listing unavailable at zero. Requests cannot exceed availability.
- **Verification:** recipient organizations start as `pending` and cannot submit requests until an administrator approves them.
- **Matching:** transparent rule-based scoring (distance, category need, urgency, quantity fit, capacity) with human-readable reasons. It is explicitly not labelled as AI and needs no external API.
- **Impact:** totals come from database rows. "Waste diverted" is 1 kg recorded per kg redistributed. "Estimated meals" divides kg by an explicit 0.5 kg/meal assumption. No unverified carbon or scientific claims are made. The methodology is shown on the impact page.
- **Locations:** maps and distances use only coordinates provided in listings or saved profiles. Demo locations are marked. No live tracking is claimed.
- **Uploads:** JPG/PNG/WEBP only, maximum 5 MB per file, validated with Pillow before storage.
- **Food safety:** the platform displays a reminder that donors remain responsible for safe food handling; listings are not certified as safe.
