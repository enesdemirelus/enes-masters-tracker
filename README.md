# Masters Tracker

A personal command center for master's program applications. The dashboard opens
on what needs attention — upcoming deadlines, letter progress, per-school
checklist completion, fees and decisions. **Schools** is the full sortable,
searchable table of programs, and each school gets its own workspace at
`/schools/<id>` with an editable checklist, recommendation-letter requests, key
dates (deadline, applied, decision), fee and portal links, and free-form notes.
**Deadlines** rolls every program up into overdue / next 7 days / later / done,
**Recommenders** tracks who is writing which letter and how far along it is, and
**Compare** puts up to four programs side by side. "Export data" in the sidebar
downloads the whole tracker as JSON. Single user, behind a Better Auth sign-in; desktop sidebar
collapses to a drawer below 768px.

## Stack

- [Next.js 15](https://nextjs.org) (App Router)
- [Mantine v8](https://mantine.dev) for UI
- [Prisma](https://www.prisma.io) as the ORM
- SQLite (`data/tracker.db`) as the database — self-hosted, see [DEPLOY.md](DEPLOY.md)

## Environment variables

Create a `.env` file with:

- `DATABASE_URL` — SQLite file, e.g. `file:../data/tracker.db` (relative to `prisma/`)
- `LOGO_DEV_API_KEY` — API key for [logo.dev](https://logo.dev), used to fetch school logos
- `TAVILY_API_KEY` — [Tavily](https://tavily.com) key for the Discover page (school research)
- `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL` — sign-in via [Better Auth](https://better-auth.com) (sign-up disabled; add accounts with `npm run user:add -- you@example.com "Name"`); optional `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` for Google sign-in

## Running locally

```bash
npm install
npm run db:migrate
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) to view the tracker.

## Schema changes

The Prisma schema lives at `prisma/schema.prisma`. After editing it, create and
apply a migration:

```bash
npx prisma migrate dev --name <change>
```

This also regenerates the Prisma Client (output at `app/generated/prisma`).
