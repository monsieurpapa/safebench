# SafeBench

Bilingual (English / French) occupational health and safety learning platform for the mining sector in the DRC, built on the structure of ISO 45001:2018. For mining companies, safety agents and contractors.

## What it does

- **Two learning paths**: safety agent (8 modules) and contractor (6 modules). Each module has short lessons tied to ISO 45001 clause numbers and mining examples, then a quiz scored on the server.
- **Practice tools**: 5×5 risk matrix, hierarchy-of-controls drill, field decision scenarios, flashcards.
- **Accounts and companies**: a mine or contractor company creates its space, shares an invite code or link, and sees each member's progress, certificates and last activity. Admins can promote or remove members.
- **Certificates**: issued automatically when a learner passes every module of a path, valid 12 months (`CERT_VALID_MONTHS`). Each has a verification code and a QR code. Scanning the QR with any phone camera opens a public gate-check page (`/#check-CODE`) that shows valid / expires soon / expired / not found. Printable or saved as PDF from the browser.
- **Refresher**: from 30 days before expiry, the holder takes a short refresher (one question per module, 75% to pass) that extends the same certificate, so printed QR cards keep working.
- **Contractor compliance for mines**: each company has a partner code. A contractor company's admin enters the mine's code; once the mine approves, the mine sees each contractor worker's path and certificate status (no emails, no quiz answers). Either side can disconnect.
- **Password reset**: by email when Resend is configured, or by a one-time 24-hour link the company admin creates and sends by WhatsApp. A reset or password change signs out all other sessions.
- **AI safety tutor**: answers questions in French or English, tied to ISO 45001 clauses and the module being studied, with a daily limit per user. Uses the Anthropic API.

Lessons paraphrase the standard and point to clause numbers; they never reproduce the ISO text. Learners should get the official standard from ISO or their national standards body. DRC law content is for study only and should be checked against the current official texts.

## Stack

Node.js 20+, Express, PostgreSQL. Plain HTML/CSS/JS front end in `public/`, no build step.

```
server/index.js    API routes, sessions, static files
server/db.js       Postgres pool, schema (created on start), session secret
server/content.js  Course content: lessons, quizzes and answers (answers stay on the server)
server/tutor.js    AI tutor (Anthropic Messages API)
public/            Single-page app
test/              API tests (node:test)
```

## Environment variables

| Variable | Required | Notes |
|---|---|---|
| `DATABASE_URL` | yes | Postgres connection string. On Railway: `${{Postgres.DATABASE_URL}}` |
| `NODE_ENV` | recommended | `production` turns on secure cookies |
| `ANTHROPIC_API_KEY` | for the AI tutor | Without it the app runs and hides the tutor |
| `AI_MODEL` | no | Default `claude-sonnet-5-5` |
| `TUTOR_DAILY_LIMIT` | no | Questions per user per 24 h, default 30 |
| `JWT_SECRET` | no | If unset, a random secret is created once and stored in the database |
| `PGSSL` | no | `true` to force TLS to Postgres (public connection URLs) |
| `RESEND_API_KEY` | for reset emails | From resend.com. Without it, resets go through admin-created links |
| `MAIL_FROM` | for reset emails | e.g. `SafeBench <no-reply@yourdomain.cd>`, on a domain verified in Resend |
| `APP_URL` | no | Public address used in emails and QR codes; defaults to the address of the request |
| `CERT_VALID_MONTHS` | no | Certificate validity, default 12 |

## Run locally

```
npm install
DATABASE_URL=postgres://user:pass@localhost:5432/safebench npm start
# open http://localhost:3000
```

Tests need a throwaway database:

```
DATABASE_URL=postgres://user:pass@localhost:5432/safebench_test npm test
```

## Deploy on Railway

1. Add a PostgreSQL database to the project.
2. Add a service from this repo. Set `DATABASE_URL=${{Postgres.DATABASE_URL}}` and `NODE_ENV=production`.
3. Generate a domain. Health check: `/api/health`.
4. To switch on the tutor, add `ANTHROPIC_API_KEY` in the service variables yourself.

## Roadmap ideas

- Company-specific modules generated from a mine's own procedures (upload a procedure, AI drafts lessons and quizzes for a safety lead to review)
- Swahili and Lingala
- Offline mode for sites with weak connectivity
- Automatic email / WhatsApp reminders before certificates expire
