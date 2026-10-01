# Aveniq DataViz

> **Enterprise Data Intelligence Platform** — transform raw datasets into statistically rigorous, business-focused analytical reports through a modern web interface.

---

## 🌐 Live Demo

**[https://aveniqdataviz.insforge.site/](https://aveniqdataviz.insforge.site/)**

The link above points to the **currently deployed, live application**. This GitHub repository contains the complete source code. The backend is hosted separately (not on GitHub Pages).

---

## 📌 Project Status

**Beta / Free Version** — The platform is fully functional and actively developed. It is available for public use under a free plan. As a beta release, the following apply:

- Core analytical pipeline (13 stages) is implemented and tested on real datasets.
- Enterprise-scale reliability, 99.9% uptime SLAs, and multi-tenant isolation are planned for the paid Enterprise edition.
- Claims in this README reflect the actual implemented state, not roadmap aspirations.

---

## 🎯 What Is Aveniq DataViz?

Aveniq DataViz is a full-stack data intelligence platform that enables users to:

1. **Upload** datasets (CSV, XLSX, XLS, JSON) and receive instant quality profiling.
2. **Analyse** data through a 13-stage statistical pipeline covering descriptive statistics, outlier detection, time intelligence, correlation analysis, and domain-specific KPIs.
3. **Visualise** results through an intelligent chart recommendation engine (20+ chart types).
4. **Export** executive briefings as PDF, multi-sheet Excel, CSV, JSON, or PNG/SVG.
5. **Manage** projects with persistent layouts, filters, and audit history.

---

## ✨ Key Features

| Area | Capabilities |
|---|---|
| **Data Ingestion** | CSV, XLSX, XLS, JSON; encoding detection; streaming for large files (100k+ rows) |
| **Data Quality** | 0–100 quality score across Completeness, Consistency, Validity, Uniqueness, Integrity |
| **Statistical Analysis** | Mean/median/mode, IQR, std dev, skewness, kurtosis, z-scores, Pearson/Spearman/Kendall correlation, confidence intervals |
| **Outlier Detection** | Tukey's IQR method + Z-score method with configurable thresholds |
| **Time Intelligence** | YoY/MoM growth, CAGR, rolling averages, SMA, EMA, trend decomposition |
| **Domain KPIs** | Sales (RFM, AOV, Pareto), HR (headcount, attrition), Finance (profitability, variance) |
| **Visualization Engine** | 20+ chart types; rule-based recommendation with statistical justification |
| **Export** | PDF executive briefing, multi-sheet Excel, CSV, JSON, PNG/SVG |
| **Authentication** | JWT-based auth with OTP email verification, password reset, account lockout |
| **Project Management** | Save, reopen, archive, delete, and duplicate analytical projects |

---

## 🏗️ Technology Stack

### Frontend
| Technology | Purpose |
|---|---|
| React 19 + TypeScript | UI framework |
| Vite 8 | Build tool & dev server |
| Recharts | Data visualisation |
| Framer Motion + GSAP | Animations |
| Zustand | State management |
| React Router v7 | Client-side routing |
| jsPDF + html2canvas | PDF & image export |
| PapaParse + xlsx | CSV/Excel parsing |
| InsForge SDK | BaaS client (auth, database, email) |

### Backend
| Technology | Purpose |
|---|---|
| Python 3.11+ | Runtime |
| FastAPI | HTTP framework |
| SQLAlchemy + PostgreSQL | Production database |
| SQLite | Local development database |
| Pandas / NumPy / SciPy | Statistical computation |
| scikit-learn | ML & PCA utilities |
| bcrypt + JWT (PyJWT) | Authentication & token signing |
| uvicorn | ASGI server |

### Infrastructure
| Service | Role |
|---|---|
| InsForge BaaS | PostgreSQL hosting, auth, email, storage |
| Vercel | Frontend static deployment (optional) |

---

## 🗂️ Project Architecture

```
aveniq-dataviztool/
├── src/                        # React/TypeScript frontend
│   ├── pages/                  # Route-level page components
│   │   ├── dashboard/          # Dashboard, Analysis, MyProjects, Compare
│   │   └── ...                 # Landing, Auth, Marketing pages
│   ├── components/             # Reusable UI components
│   ├── services/               # API clients (insforge.ts, api.ts)
│   ├── store/                  # Zustand state stores
│   ├── utils/                  # Analyser, aggregator, export generators
│   ├── hooks/                  # Custom React hooks
│   └── workers/                # Web workers for heavy computation
│
├── backend/                    # Python/FastAPI backend
│   ├── main.py                 # Application entry point
│   ├── config.py               # Settings (loaded from .env)
│   ├── database.py             # SQLAlchemy models & DB init
│   ├── api/                    # Route handlers
│   │   ├── auth.py             # Registration, login, OTP, JWT
│   │   ├── projects.py         # Project CRUD & analysis pipeline
│   │   ├── forms.py            # Contact, feedback, talent forms
│   │   ├── admin.py            # Admin endpoints
│   │   └── privacy.py          # GDPR/privacy request handling
│   ├── services/               # Business logic
│   │   ├── analytics/          # Statistical computation engine
│   │   ├── email_service.py    # SMTP email delivery
│   │   ├── backup_service.py   # Backup & recovery
│   │   ├── health_service.py   # System health monitoring
│   │   └── ...
│   ├── middleware/             # Security headers, rate limiting
│   ├── requirements.txt        # Python dependencies
│   └── .env.example            # ← Template — copy to .env
│
├── insforge/                   # Database migration scripts
│   └── migrations/             # SQL schema migrations
│
├── public/                     # Static frontend assets
├── .env.example                # ← Frontend env template
├── .env.development            # ← Local dev env (safe defaults)
├── package.json                # Frontend dependencies
├── vite.config.ts              # Vite build & dev configuration
├── vercel.json                 # Vercel deployment headers & rewrites
└── Procfile                    # Process definition (Heroku/Railway style)
```

---

## 🚀 Local Development Setup

### Prerequisites
- **Node.js** ≥ 18.x
- **Python** ≥ 3.11
- **Git**
- An **InsForge** project (free tier available at [insforge.dev](https://insforge.dev)) **or** use SQLite for backend-only local development

---

### 1. Clone the Repository

```bash
git clone https://github.com/sparxweb/aveniq-dataviz.git
cd aveniq-dataviz
```

---

### 2. Frontend Setup

```bash
# Install dependencies
npm install

# Configure environment variables
cp .env.example .env.development
# Edit .env.development and fill in your VITE_INSFORGE_URL and VITE_INSFORGE_ANON_KEY
```

---

### 3. Backend Setup

```bash
cd backend

# Create virtual environment
python -m venv venv

# Activate (Windows):
venv\Scripts\activate
# Activate (macOS/Linux):
source venv/bin/activate

# Install dependencies
pip install -r requirements.txt

# Configure environment variables
cp .env.example .env
# Edit .env — see the Environment Variables section below
```

---

### 4. Environment Variables

#### Frontend (`/.env.development`)

| Variable | Required | Description |
|---|---|---|
| `VITE_API_URL` | Yes | Backend API base URL (`http://localhost:8000/api/v1` for local) |
| `VITE_INSFORGE_URL` | Yes | InsForge project URL |
| `VITE_INSFORGE_ANON_KEY` | Yes | InsForge public anon key |

#### Backend (`/backend/.env`)

| Variable | Required | Description |
|---|---|---|
| `DATABASE_URL` | Yes | PostgreSQL connection string or `sqlite:///./aveniq_dev.db` |
| `JWT_SECRET_KEY` | Yes | Strong random secret ≥ 32 chars |
| `JWT_ALGORITHM` | No | Default: `HS256` |
| `ACCESS_TOKEN_EXPIRE_MINUTES` | No | Default: `10080` (7 days) |
| `SMTP_HOST` | No | SMTP server hostname |
| `SMTP_PORT` | No | SMTP port (default: `587`) |
| `SMTP_USER` | No | SMTP sender email address |
| `SMTP_PASSWORD` | No | Gmail App Password (if using Gmail) |
| `INSFORGE_URL` | Yes | InsForge project URL |
| `INSFORGE_ANON_KEY` | Yes | InsForge anon key |
| `ALLOWED_ORIGINS` | No | Comma-separated CORS origins |
| `FRONTEND_URL` | No | Frontend URL (used in email templates) |
| `ENVIRONMENT` | No | `development` / `staging` / `production` |

> **Local SQLite mode**: Set `DATABASE_URL=sqlite:///./aveniq_dev.db` to use a local SQLite database without needing a PostgreSQL server. Email delivery will be simulated locally (OTPs logged to console).

---

### 5. Start the Application

**Start backend** (from `backend/` directory with venv active):
```bash
uvicorn main:app --reload --port 8000
```

**Start frontend** (from project root):
```bash
npm run dev
```

Open [http://localhost:5173](http://localhost:5173) in your browser.

The Vite dev server proxies `/api` requests to `http://localhost:8000` automatically.

---

### 6. Database Migration (PostgreSQL)

If using PostgreSQL (production), run the migrations:

```bash
# Using the InsForge CLI
cd insforge
npx @insforge/cli db query --file migrations/001_create_tables.sql
```

Or run `insforge/migrate.ps1` on Windows PowerShell (requires InsForge CLI credentials).

---

## 🧪 Testing

### Backend

```bash
cd backend
# With venv active:
python -m pytest tests/ -v

# Quick import check:
python -c "import main; print('Backend imports OK')"
```

### Frontend

```bash
# Type checking:
npx tsc --noEmit

# Linting:
npm run lint

# Build validation:
npm run build
```

---

## 🔒 Security

- **All credentials and production secrets are stored exclusively through environment variables and are never committed to this repository.**
- The `backend/.env` file is excluded by `.gitignore` and must be created locally from `backend/.env.example`.
- JWT tokens are signed server-side; no private keys are embedded in frontend code.
- The `VITE_INSFORGE_ANON_KEY` is a *public anonymous key* designed for browser use (equivalent to a Supabase anon key). Row-Level Security (RLS) policies on the database enforce access control.
- Server-side secrets (`INSFORGE_SERVICE_KEY`, `JWT_SECRET_KEY`, `SMTP_PASSWORD`, `DATABASE_URL`) are only accessed by the FastAPI backend.
- If you believe you have found a security vulnerability, please report it via the [Security Disclosure form](https://aveniqdataviz.insforge.site/trust) rather than opening a public issue.

---

## 🌍 Deployment

The live application is hosted on InsForge at:
**[https://aveniqdataviz.insforge.site/](https://aveniqdataviz.insforge.site/)**

The **GitHub repository is the source code repository only** — it does not automatically deploy to production. If CI/CD integration with the hosting platform is configured in the future, it will be documented here.

### Frontend Deployment (Vercel)
The frontend can be deployed to Vercel. `vercel.json` is included with security headers and SPA rewrites pre-configured.

### Backend Deployment
The `Procfile` supports Heroku/Railway-style deployments. The backend requires:
- A PostgreSQL database (provided by InsForge)
- All environment variables from `backend/.env.example`

---

## 🔮 Future Development

- **Enterprise Edition**: Multi-tenant workspaces, SSO/SAML, audit compliance, dedicated infrastructure.
- **Advanced ML**: Anomaly detection, forecasting with confidence intervals, clustering.
- **Real-Time Collaboration**: Shared project editing with operational transforms.
- **Geospatial Analysis**: Map-based visualizations for coordinate and regional data.
- **API Access**: Public REST API for programmatic dataset submission and result retrieval.

---

## 📄 License

Copyright © 2026 A&W Pvt. Ltd. All rights reserved.

This repository is provided for reference and collaboration. Contact the team at [aveniqdataviz.insforge.site/contact](https://aveniqdataviz.insforge.site/contact) for licensing enquiries.

---

## 🤝 Contributing

This is currently a private/closed-source project. If you discover a bug or security issue, please use the reporting channels above.
