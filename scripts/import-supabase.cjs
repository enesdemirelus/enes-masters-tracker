// One-time import of a Supabase/Postgres dump (pg_dumpall plain SQL, optionally .gz)
// into the local SQLite database. Wipes the Schools table first.
// Usage: node scripts/import-supabase.cjs db-backup/<file>.backup.gz
try { require("node:process").loadEnvFile(".env"); } catch {} // optional locally
const fs = require("node:fs");
const zlib = require("node:zlib");
const { PrismaClient } = require("../app/generated/prisma");

const file = process.argv[2];
if (!file) {
  console.error("usage: node scripts/import-supabase.cjs <dump.sql[.gz]>");
  process.exit(1);
}
let sql = fs.readFileSync(file);
if (file.endsWith(".gz")) sql = zlib.gunzipSync(sql);
sql = sql.toString("utf8");

// Decode one field of Postgres COPY text format.
function decode(v) {
  if (v === "\\N") return null;
  return v.replace(/\\(.)/g, (_, c) => ({ t: "\t", n: "\n", r: "\r", b: "\b", f: "\f", v: "\v" })[c] ?? c);
}

function copyRows(table) {
  const re = new RegExp(`^COPY public\\."${table}" \\(([^)]*)\\) FROM stdin;\\n([\\s\\S]*?)^\\\\\\.$`, "m");
  const m = sql.match(re);
  if (!m) throw new Error(`table ${table} not found in dump`);
  const cols = m[1].split(",").map((c) => c.trim().replace(/"/g, ""));
  return m[2]
    .split("\n")
    .filter((l) => l.length)
    .map((line) => Object.fromEntries(line.split("\t").map((v, i) => [cols[i], decode(v)])));
}

const BOOL = new Set(["removed", "non_thesis_option", "professional_masters"]);
const INT = new Set(["recommendation_count", "sort_order"]);
const DATE = new Set(["applied_date", "deadline", "decision_date"]);

function convert(row) {
  const out = {};
  for (const [k, v] of Object.entries(row)) {
    if (k === "priority" || k === "application_fee") continue; // columns dropped from the schema
    if (v === null) out[k] = null;
    else if (BOOL.has(k)) out[k] = v === "t";
    else if (INT.has(k)) out[k] = Number(v);
    // timestamp(3) without time zone — Prisma wrote these as UTC
    else if (DATE.has(k)) out[k] = new Date(v.replace(" ", "T") + "Z");
    else out[k] = v;
  }
  return out;
}

(async () => {
  const prisma = new PrismaClient();
  const data = {
    schools: copyRows("Schools").map(convert),
  };
  await prisma.$transaction([
    prisma.schools.deleteMany(),
    prisma.schools.createMany({ data: data.schools }),
  ]);
  for (const [k, v] of Object.entries(data)) console.log(`${k}: ${v.length}`);
  await prisma.$disconnect();
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
