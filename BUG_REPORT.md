# TalentLens AI — QA Audit & Bug Report

**Date:** 2026-12-30  
**Repository:** `https://github.com/omdihora/TalentlensAI` (`main`)  
**Scope:** Full-stack codebase audit, automated backend test suite (`pytest`), TypeScript typecheck (`tsc --noEmit`), Vite production build, security/RBAC isolation, extraction/matching/email/ATS/Excel engines, and live Render smoke checks.

---

## Summary Table

| Metric | Result |
|---|---|
| Backend Automated Tests (`pytest -v --reuse-db`) | **12 / 12 PASSED** (0 failed) |
| Django System Check (`manage.py check`) | **0 issues** |
| Migrations Check (`makemigrations --check --dry-run`) | **No changes detected** |
| TypeScript Check (`npx tsc --noEmit`) | **0 errors** |
| Production Frontend Build (`tsc -b && vite build`) | **3,189 modules, 0 errors** (`index-*.js`: `550.9 KB` raw / `144.64 KB` gzip) |
| Labelled Email Classifier Suite | **8 / 8 (100%)** on synthetic test fixtures |
| ATS Single-Page PDF Guarantee | **1 page** verified via PyMuPDF (`fitz`) |
| Bugs Discovered in This Audit | **3** (1 P0, 1 P1, 1 P2) |
| Bugs Fixed & Verified | **3 / 3** |
| Tools Not Installed Locally (Skipped) | `Playwright`, `Vitest`, `React Testing Library`, `Lighthouse` |

---

## Bugs Discovered & Fixed

### BUG-QA-03 — Candidate Portal Resume Isolation Leak (P0 — Security / Privacy)
- **Affected Files:**
  - `backend/candidates/portal_urls.py`
  - `backend/accounts/views.py`
- **Reproduction Steps:**
  1. Assign a `candidate` user to the same `Organization` as a `recruiter` or another candidate.
  2. Call `GET /api/portal/candidate/resumes/` or `GET /api/portal/candidate/dashboard/`.
- **Expected Behaviour:** A candidate can ONLY see resumes they uploaded (`uploaded_by=request.user`).
- **Actual Behaviour:** Both endpoints filtered by `Resume.objects.filter(organization=request.user.organization)` without checking `uploaded_by`, which would expose recruiter or other candidates' resumes if an org was shared.
- **Root Cause:** Missing `uploaded_by=request.user` ownership filter in candidate portal views, and `GoogleAuthView` assigning new Google candidates to the first existing org.
- **Fix Implemented:**
  - Added `uploaded_by=user` / `uploaded_by=request.user` filters to `CandidatePortalDashboardView` and `CandidatePortalResumesView`.
  - Updated `GoogleAuthView` to create a dedicated isolated `Organization` (`"<Name> (Candidate)"`) for each new Google candidate.
- **Regression Test:** Added inside `TestEndToEndAPIAndSecurity.test_auth_upload_match_reports_and_isolation` (verifies candidate sharing `org_a` receives `0` resumes both before and after Recruiter A uploads `riya_verma.pdf`).
- **Status:** **Resolved & Verified (PASS)**

---

### BUG-QA-01 — Stale E2E Test Called Disabled Public Recruiter Signup (P1 — Test Suite Regression)
- **Affected File:** `backend/tests/test_talentlens.py`
- **Reproduction Steps:** Run `pytest -v` in `backend/`.
- **Expected Behaviour:** `POST /api/auth/register/` returns `403 Forbidden` (public recruiter signup is intentionally disabled), and the E2E test uses isolated authorized recruiter accounts.
- **Actual Behaviour:** `test_auth_upload_match_reports_and_isolation` failed with `AssertionError: assert 403 == 201`.
- **Root Cause:** Test was not updated after locking down recruiter/admin portals to unique authorized credentials.
- **Fix Implemented:** Updated the test to explicitly assert `POST /api/auth/register/` returns **`403 Forbidden`**, create isolated test recruiter/candidate users, and log in via role-locked endpoints (`/api/auth/recruiter/login/` and `/api/auth/candidate/login/`).
- **Retest Result:** `12 passed, 0 failed` in `pytest -v --reuse-db`.
- **Status:** **Resolved & Verified (PASS)**

---

### BUG-QA-02 — N+1 Query in Multi-Sheet Excel Export (P2 — Performance)
- **Affected File:** `backend/inbox/excel_export.py`
- **Reproduction Steps:** Export recruitment workbook via `build_recruitment_workbook()` with many emails.
- **Expected Behaviour:** Fetch `MatchingResult` rows in a single batched query.
- **Actual Behaviour:** Executed `MatchingResult.objects.filter(candidate=c, job=r.job).first()` inside every row loop across 7 worksheets (up to `7 × N` redundant Supabase queries).
- **Root Cause:** Missing prefetch/batch map for `(candidate_id, job_id)` match results.
- **Fix Implemented:** Preloaded all relevant `MatchingResult` objects in 1 query into `match_map[(candidate_id, job_id)]` and replaced the per-row DB lookup with an O(1) dictionary lookup.
- **Retest Result:** Verified cleanly alongside `_safe()` Excel formula-injection tests.
- **Status:** **Resolved & Verified (PASS)**

---

## Previously Fixed Issues (Retained & Verified in Earlier Commits)
- `b3663aa` — Normalized frontend `VITE_API_BASE_URL` `/api` prefix, added root health route `/`, set `healthCheckPath: /api/health/` in `render.yaml`.
- `e08cb1a` — Fixed `CORS_ALLOWED_ORIGINS` stripping trailing slashes and always including `FRONTEND_URL`.
- `004a1a2` — Added 100-point ATS Resume Analyzer, Mistakes Detector, Optimizer & PDF Export (`/recruiter/ats-optimizer`, `/candidate/ats-optimizer`, and Candidate Detail tab).
- `927dc27` — Upgraded ATS PDF generator to guaranteed single-page layout (auto-fit density presets, right-aligned dates, clickable links) and detailed mistake explanations (`why_it_matters`, `score_impact`, `fix`).
- `7a100c5` — Stopped infinite `Secure PDF preview loading...` spinner with timeout and fallback UI.
- `f2c03ab` — Switched Render to `STORAGE_BACKEND=supabase` with `x-upsert: true` and migrated 7 existing resumes to Supabase Storage.
- `d103edd` / `3fdf372` — Locked Admin & Recruiter portals to unique credentials only (disabled public recruiter signup & staff Google login; removed `2302031800017@silveroakuni.ac.in` from recruiter role).

---

## Test Suite Breakdown (`backend/tests/test_talentlens.py`)
1. `test_aliases_and_symbols_preserved` — **PASS**
2. `test_false_positive_guards` (`Java vs JavaScript`, `react` verb, `SQLite vs MySQL`, `Python vs TensorFlow`) — **PASS**
3. `test_negation_detection` (`No experience with AWS`) — **PASS**
4. `test_overlapping_experience_merged` (Jan 2022–Dec 2023 + Jun 2022–Jun 2024 = 30 mos) — **PASS**
5. `test_prompt_injection_sanitized` — **PASS**
6. `test_exact_formula_and_weight_redistribution` (`(100*45 + 50*15)/60 = 87.5`) — **PASS**
7. `test_name_invariance` (`Aarav Sharma` vs `Emily Johnson` produce identical scores) — **PASS**
8. `test_auth_upload_match_reports_and_isolation` (recruiter signup 403, org isolation, candidate resume isolation, duplicate SHA-256, corrupted PDF 400, PDF/Excel/CSV reports, dashboard stats) — **PASS**
9. `test_matching_edge_cases_and_determinism` (`TensorFlow vs PyTorch`, `SQL vs MySQL`, `ML vs Machine Learning`, unrelated resume = 0.0, repeated score determinism) — **PASS**
10. `test_email_classifier_labelled_suite` (8/8 synthetic emails) — **PASS**
11. `test_ats_single_page_pdf_and_detailed_mistakes` (1-page PDF verified via `fitz`, `why_it_matters` + `score_impact` verified) — **PASS**
12. `test_excel_formula_injection_guard` (`=`, `+`, `@` prefixed with `'`) — **PASS**

---

## Performance & Bundle Notes (Measured)
- `dist/assets/react-three-fiber.esm-*.js`: `805.3 KB` (already lazy-loaded via `React.lazy`)
- `dist/assets/index-*.js`: `550.9 KB` (`144.64 KB` gzip) — slightly above Vite's `500 KB` advisory chunk warning; lazy-loading page routes can reduce initial load further.
- `dist/assets/charts-*.js`: `436.7 KB` (`118.75 KB` gzip)
- `dist/assets/vendor-*.js`: `178.5 KB`
- `dist/assets/motion-*.js`: `135.1 KB`
- `dist/assets/query-*.js`: `101.8 KB`
- `dist/assets/index-*.css`: `77.8 KB` (`13.49 KB` gzip)

---

## Skipped / Requires Separate Setup
- **Playwright 13-viewport matrix & Lighthouse audits:** Not installed in `frontend/package.json` (`playwright`, `vitest`, `@testing-library/react`, `lighthouse`). Earlier live Chrome QA already covered desktop Admin, Candidate, and Recruiter portals.
- **Live email sending / Google Sheets mutations:** Intentionally skipped during automated testing to avoid sending real emails or modifying production records.
- **Supabase `resumes` bucket visibility:** Currently set to `public: true` in Supabase Storage metadata — recommend toggling **Public bucket OFF** in Supabase Dashboard for strict private storage.
- **Duplicate `test_postgres` teardown warning:** Running `pytest` against Supabase Postgres leaves `test_postgres` locked when another session connects; `--reuse-db` resolves it cleanly.
