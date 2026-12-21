# Deploying on the Raspberry Pi (notes for Claude Code on the server)

- Next.js 15 + Prisma, database is **SQLite**: one file at `data/tracker.db` (path set by `DATABASE_URL="file:../data/tracker.db"` in `.env`, relative to `prisma/`). No DB server. `.env` also needs `LOGO_DEV_API_KEY` and `TAVILY_API_KEY` (Discover page; server-side only).
- First deploy: `npm ci && npm run db:migrate && npm run build`. To load the old Supabase data once: `npm run db:import -- db-backup/<dump>.backup.gz` (wipes app tables, then imports).
- Run: `npm start` (binds `127.0.0.1:3000`; override with `TRACKER_HOST`/`TRACKER_PORT`). Keep it alive with a systemd service (`WorkingDirectory`=repo, `ExecStart=/usr/bin/npm start`, `Restart=always`).
- Expose only over Tailscale: `tailscale serve --bg 3000` (HTTPS, tailnet-only). Never bind 0.0.0.0 or use `tailscale funnel` — the app has no login; Tailscale is the auth.
- Update: `git pull && npm ci && npm run db:migrate && npm run build && sudo systemctl restart <service>`.
- Schema change: edit `prisma/schema.prisma`, run `npx prisma migrate dev --name <x>` on the dev machine, commit the migration; the Pi only runs `db:migrate`.
- Backups: `npm run db:backup` (needs `sqlite3` CLI) writes `backups/tracker-<ts>.db`; cron it daily. Restore = stop service, copy file over `data/tracker.db`, start.
- Never commit `.env`, `data/`, `backups/`, `db-backup/` (all gitignored).
