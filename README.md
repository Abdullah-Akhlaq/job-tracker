# Job Tracker

A small full-stack app for a job search in Germany. It tracks applications on a board, compares a CV with a job description, and drafts a cover letter with Claude.

![Board with sample applications in five stages](docs/board.jpg)

## Features

- Board with five stages, from saved to offer or rejected
- Follow-up reminder 14 days after an application was sent
- CV match: score, strengths, gaps and the German level the job asks for
- Cover letter that streams in as it is written and stays editable
- Demo mode with clearly labelled sample results, no credentials needed

## Run it

Needs Node.js 24 or newer.

```bash
npm install
cp .env.example .env.local
npm run dev
```

Open http://localhost:3000. The example settings start the app in demo mode.

For real AI results, remove `DEMO_MODE=1` from `.env.local` and add credentials:

```bash
ant auth login   # or set ANTHROPIC_API_KEY, ant CLI: https://platform.claude.com/docs/en/cli-sdks-libraries/cli/quickstart
```

API usage is billed to your Claude Console organization.

## How it works

| Part | Choice |
|---|---|
| App | Next.js App Router, React, TypeScript, Tailwind CSS |
| Data | SQLite through Node's built-in `node:sqlite` |
| Validation | Zod, shared by the API routes and the AI output |
| AI | Claude Opus 5.6 through the official TypeScript SDK |

- `src/lib/ai.ts` holds both AI calls. The CV match uses structured output, so the reply follows a Zod schema.
- The prompt tells Claude to use only facts from the CV and to put missing details in square brackets.
- A cover letter is saved only when it is complete. An interrupted draft never replaces the previous one.
- If Claude declines a request, the API retries it on a fallback model.

## Checks

```bash
npm test
npm run typecheck
npm run lint
```

## Limits

- It is built for one person and has no login. Do not put it on the public internet with real data or an API key.
- The CV and job description are sent to the Claude API when an AI feature is used.
- The database is a local file, so hosting needs a persistent disk.
