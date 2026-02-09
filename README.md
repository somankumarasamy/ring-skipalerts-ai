<div align="center">
<img width="1200" height="475" alt="GHBanner" src="https://github.com/user-attachments/assets/0aa67016-6eaf-458a-adb2-6e31a0763ed6" />
</div>

# SkipAlerts AI

SkipAlerts AI is a calm-first home routine guardian that detects when important routines do **not** happen (for example: bins not out, garage not secured, kids not arrived, mailbox-check routine missed).

## Core Architecture

![Architectural Diagram 2](public/images/Architectural%20Diagram%202.png)

- `Gemini 3 Flash` (`gemini-3-flash-preview`) for fast visual/sensor interpretation.
- `Gemini 3 Pro` (`gemini-3-pro-preview`) for temporal/context reasoning and alert decisions.
- Stateful reasoning loop with tool calls, context cache, and post-model policy enforcement.

Detailed design: `ARCHITECTURE.md`

## Features

- Routine-failure detection (not generic motion-alert monitoring).
- Multi-agent pipeline: vision agent, sensor agent, reasoning agent.
- Rule-based urgency and policy guardrails.
- Duplicate alert suppression and cooldown handling.
- Judge login with server-side session cookies.
- Live monitor + scenario/suite testing panel.

## Prerequisites

- Node.js 20+
- npm
- Gemini API key

## Environment Variables

Create a root `.env` file:

```env
GEMINI_API_KEY=your_gemini_key
JUDGE_USERNAME=judge
JUDGE_PASSWORD=your_secure_password
SESSION_SECRET=your_random_secret
COOKIE_SECURE=false
PORT=3000
```

Notes:
- Use `COOKIE_SECURE=true` in HTTPS production.
- `SESSION_SECRET` should be long and random.

## Run Locally

1. Install dependencies:

```bash
npm install
```

2. Run dev server (auth API + Vite middleware):

```bash
npm run dev
```

3. Open:

`http://localhost:3000`

## Scripts

- `npm run dev` - Node server + Vite middleware (recommended local mode)
- `npm run dev:vite` - Vite-only frontend dev server
- `npm run build` - Production frontend build (`dist`)
- `npm run start` - Production server (`server.mjs`, serves `dist`)
- `npm run preview` - Alias of production server

## Docker

This repo uses a production `Dockerfile` with build arg for API key (no hardcoded key).

Build:

```bash
docker build --build-arg GEMINI_API_KEY=your_gemini_key -t skipalerts-ai .
```

Run:

```bash
docker run -p 8080:8080 \
  -e JUDGE_USERNAME=judge \
  -e JUDGE_PASSWORD=your_secure_password \
  -e SESSION_SECRET=your_random_secret \
  -e COOKIE_SECURE=false \
  skipalerts-ai
```

Open: `http://localhost:8080`

## Deploy to Google Cloud Run (Source Deploy)

```bash
gcloud auth login
gcloud config set project YOUR_PROJECT_ID
gcloud services enable run.googleapis.com cloudbuild.googleapis.com artifactregistry.googleapis.com

gcloud run deploy skipalerts-ai \
  --source . \
  --region us-central1 \
  --allow-unauthenticated \
  --set-build-env-vars GEMINI_API_KEY=YOUR_GEMINI_KEY \
  --set-env-vars NODE_ENV=production,COOKIE_SECURE=true,JUDGE_USERNAME=judge,JUDGE_PASSWORD=YOUR_PASSWORD,SESSION_SECRET=YOUR_SESSION_SECRET
```

## Testing Guide

- Judge test instructions: `components/testing instructions.md`
- Recommended: Reset before each suite and test one category at a time to reduce cross-routine interference.

## Known Testing Constraints

- Sensor hardware is simulated in demo mode.
- Real-world durations are compressed into short testing windows.
- Live schedule/weather checks can add variability in controlled tests.

## Security Notes

- Do not commit real keys or credentials.
- `Dockerfile.local` is intentionally gitignored for local-only usage.
- If any key was exposed, rotate it immediately in Google Cloud Console.
