# TalentLens AI — Resume Screening & Candidate Matching Platform

TalentLens AI is a full-stack, production-oriented AI-powered Resume Screening and Candidate Matching System built with **React + TypeScript + Vite + Tailwind CSS + Framer Motion + GSAP + Recharts**, **Django REST Framework + SimpleJWT + Celery + Redis**, **PostgreSQL**, **PyMuPDF / pdfplumber / OpenCV / Tesseract OCR**, **scikit-learn / Sentence Transformers**, and optional **Google Gemini API**.

---

## Architecture

```
resume screening system/
├── frontend/               # React 18, TypeScript, Vite, Tailwind, Framer Motion, GSAP, Recharts
├── backend/
│   ├── config/             # Django settings, URLs, WSGI/ASGI, Celery, exception handler
│   ├── organizations/      # Multi-tenant Organization & membership models
│   ├── accounts/           # CustomUser, JWT auth, Google OAuth, reset/verify, init_admin
│   ├── resumes/            # Private storage (local/Supabase), SHA-256 dedup, 10-stage pipeline
│   ├── candidates/         # Candidate profiles, skills, evidence, notes, status history, compare
│   ├── jobs/               # Versioned job descriptions, JD requirement extraction
│   ├── matching/           # Deterministic weighted match results & evidence breakdowns
│   ├── analytics/          # Real DB-driven dashboard statistics, charts & activity
│   ├── notifications/      # In-app notifications & activity timeline
│   ├── reports/            # ReportLab PDF, openpyxl Excel & OWASP-safe CSV exports
│   ├── administration/     # Custom Admin Panel API, audit logs, AI usage, system health
│   ├── ai_engine/          # PDF extractor, OCR, text cleaner, PII redactor, skill taxonomy/extractor,
│   │                       # experience calculator, parser, JD parser, embeddings, scorer, Gemini
│   └── tests/              # pytest + pytest-django unit & integration tests
├── evaluation/             # 30-fixture synthetic accuracy benchmark script
├── docker-compose.yml      # PostgreSQL + Redis + Backend + Celery worker + Frontend
├── Dockerfile              # Production backend container (with Tesseract OCR)
└── render.yaml             # Render deployment blueprint
```

---

## Quick Start (Windows PowerShell)

### 1. Backend
```powershell
cd backend
.\.venv\Scripts\Activate.ps1
Copy-Item .env.example .env   # edit if configuring PostgreSQL, Gemini, OAuth, or Supabase
python manage.py migrate
python manage.py seed_taxonomy
python manage.py init_admin   # interactive prompt for initial Administrator account
python manage.py runserver 8000
```

### 2. Frontend (new terminal)
```powershell
cd frontend
Copy-Item .env.example .env
npm install
npm run dev
```

Open:
- **Frontend:** http://localhost:5173
- **Backend API:** http://localhost:8000/api/health/
- **Swagger Docs:** http://localhost:8000/api/docs/
- **ReDoc:** http://localhost:8000/api/redoc/
- **Django Admin:** http://localhost:8000/django-admin/

---

## Quick Start (Linux / macOS)

```bash
cd backend
python3.11 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
python manage.py migrate
python manage.py seed_taxonomy
python manage.py init_admin
python manage.py runserver 8000
```

```bash
cd frontend
cp .env.example .env
npm install
npm run dev
```

---

## Docker Compose (PostgreSQL + Redis + Celery Worker)

```bash
docker compose up --build
```

---

## Optional Heavy ML Dependencies

The default `backend/requirements.txt` runs cleanly on lightweight hosts using **scikit-learn TF-IDF cosine similarity** for semantic responsibility alignment. To enable dense **Sentence Transformers (`all-MiniLM-L6-v2`)** and **spaCy**:

```bash
pip install sentence-transformers spacy
python -m spacy download en_core_web_sm
```

For scanned PDFs, install **Tesseract OCR** on the host (already included in the `Dockerfile`) and optionally set `TESSERACT_CMD` in `backend/.env`.

---

## Testing & Accuracy Evaluation

```powershell
cd backend
.\.venv\Scripts\pytest.exe -v
.\.venv\Scripts\python.exe ..\evaluation\evaluate_accuracy.py
```

Frontend verification:
```powershell
cd frontend
npm run typecheck
npm run build
```

---

## Environment Variables & Optional Integrations

- **Gemini AI (`GEMINI_API_KEY`, `GEMINI_MODEL`, `ENABLE_EXTERNAL_AI=True`)**: Optional. When unset or disabled, TalentLens AI automatically runs in full local NLP mode with grounded summaries and interview questions.
- **Google OAuth (`GOOGLE_CLIENT_ID`, `VITE_GOOGLE_CLIENT_ID`)**: Optional.
- **Supabase Storage (`SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `STORAGE_BACKEND=supabase`)**: Optional. Defaults to private local media storage (`backend/private_media/`).
- **PostgreSQL (`DATABASE_URL`)**: Recommended for production. Defaults to local SQLite when empty so initial setup works immediately.

---

## Responsible AI & Fairness

- Matching scores are calculated **deterministically in Python** across configurable weighted categories (default: Required Skills 45%, Preferred Skills 15%, Experience 15%, Projects & Responsibilities 15%, Education & Certifications 10%).
- Missing categories are excluded and weights redistributed proportionally.
- Protected personal characteristics and university prestige are **never** used in scoring.
- Direct personal identifiers are redacted before semantic matching or external AI calls.
- Blind review mode is supported in candidate comparison.
- The platform never automatically rejects, hires, or shortlists candidates.
