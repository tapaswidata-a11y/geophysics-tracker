# GeoPulse — Geophysics Conferences, Grants & Waivers Tracker

A static web tracker and GitHub Actions automation suite for monitoring **geophysics conferences**, **travel grants**, **fee waivers**, and **submission deadlines**, with automated email digests.

## Features
- **Interactive Web Dashboard** (`index.html`, `style.css`, `app.js`):
  - Live countdowns for abstract, travel grant, and waiver deadlines
  - Search by conference, location, subfield, or grant name
  - Filter by category (`General Geophysics`, `Seismology`, `Exploration & Applied`, `Near-Surface & Applied`) or open deadlines
  - Detailed grant eligibility/coverage modal + `.ics` calendar export
  - Dark & Light theme toggle
- **GitHub-Driven Updates**:
  - Edit `data/conferences.json` or `data/announcements.json` and push to `main`
  - **GitHub Pages** auto-deploys via `.github/workflows/deploy-pages.yml`
  - **Email Alerts** auto-run weekly (Mondays 08:00 UTC) and on data updates via `.github/workflows/deadline-alerts.yml`

## Setup on GitHub

1. **Create a GitHub repository** and push this folder:
   ```bash
   cd ~/geophysics-tracker
   git init -b main
   git add .
   git commit -m "Initial geophysics tracker setup"
   git remote add origin https://github.com/<your-username>/<your-repo>.git
   git push -u origin main
   ```

2. **Enable GitHub Pages**:
   - Go to **Settings → Pages → Build and deployment → Source** and select **GitHub Actions**.

3. **Configure Email Secrets** (**Settings → Secrets and variables → Actions**):
   - `SMTP_HOST` (e.g., `smtp.gmail.com`)
   - `SMTP_PORT` (e.g., `465`)
   - `SMTP_USER` (your email address)
   - `SMTP_PASS` (for Gmail, use a 16-character **App Password**)
   - `MAIL_FROM` (sender address)
   - `MAIL_TO` (comma-separated recipient emails)
   - *(Optional Repository Variable)* `SITE_URL`: your GitHub Pages URL (e.g., `https://<your-username>.github.io/<your-repo>/`)

## Adding Updates & Announcements
1. Add or update entries in `data/conferences.json`.
2. Add a new announcement in `data/announcements.json` with `"emailed": false`.
3. Commit and push to `main`. GitHub Actions will validate the JSON, redeploy the website, email the new announcement + upcoming deadlines, and mark `"emailed": true`.
