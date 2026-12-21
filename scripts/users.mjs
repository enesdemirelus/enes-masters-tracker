// Manage login accounts (public sign-up is disabled).
//   npm run user:add -- you@example.com "Your Name"   create, or reset password
//   npm run user:list
//   npm run user:remove -- you@example.com
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import readline from "node:readline";
import { hashPassword } from "better-auth/crypto";
import prismaPkg from "../app/generated/prisma/index.js";

try { process.loadEnvFile(".env"); } catch {} // no .env in production: vars come from the host
const prisma = new prismaPkg.PrismaClient();
const [cmd, rawEmail, ...nameParts] = process.argv.slice(2);
const email = rawEmail?.trim().toLowerCase();

// One readline for the whole run; input is hidden when stdin is a terminal.
let rl;
let piped; // non-terminal stdin: read once, hand out line by line
function askHidden(question) {
  if (!process.stdin.isTTY) {
    piped ??= readFileSync(0, "utf8").split(/\r?\n/);
    if (!piped.length) return Promise.reject(new Error("No input."));
    return Promise.resolve(piped.shift());
  }
  rl ??= readline.createInterface({ input: process.stdin, output: process.stdout, terminal: process.stdin.isTTY });
  return new Promise((resolve, reject) => {
    const onClose = () => reject(new Error("No input."));
    rl.once("close", onClose);
    if (process.stdin.isTTY) {
      rl._writeToOutput = (s) => { if (s.includes(question)) rl.output.write(s); };
    }
    rl.question(question, (answer) => {
      rl.off("close", onClose);
      if (process.stdin.isTTY) process.stdout.write("\n");
      resolve(answer);
    });
  });
}

async function add() {
  if (!email || !email.includes("@")) throw new Error('usage: npm run user:add -- you@example.com "Your Name"');
  const password = await askHidden("Password (min 10 chars): ");
  if (password.length < 10) throw new Error("Password must be at least 10 characters.");
  if (password !== (await askHidden("Repeat password: "))) throw new Error("Passwords do not match.");
  const hash = await hashPassword(password);

  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    const updated = await prisma.account.updateMany({
      where: { userId: existing.id, providerId: "credential" },
      data: { password: hash },
    });
    if (updated.count === 0) {
      await prisma.account.create({
        data: { id: randomUUID(), accountId: existing.id, providerId: "credential", userId: existing.id, password: hash },
      });
    }
    await prisma.session.deleteMany({ where: { userId: existing.id } });
    console.log(`Password updated for ${email} (other sessions signed out).`);
    return;
  }
  const id = randomUUID();
  await prisma.user.create({
    data: {
      id,
      email,
      name: nameParts.join(" ").trim() || email.split("@")[0],
      emailVerified: true,
      accounts: { create: { id: randomUUID(), accountId: id, providerId: "credential", password: hash } },
    },
  });
  console.log(`Created ${email}. Google sign-in with this email will also work if enabled.`);
}

async function list() {
  const users = await prisma.user.findMany({ include: { accounts: { select: { providerId: true } } } });
  if (!users.length) console.log("No users.");
  for (const u of users) console.log(`${u.email}  (${u.name})  via: ${u.accounts.map((a) => a.providerId).join(", ")}`);
}

async function remove() {
  if (!email) throw new Error("usage: npm run user:remove -- you@example.com");
  const { count } = await prisma.user.deleteMany({ where: { email } });
  console.log(count ? `Removed ${email}.` : `No user ${email}.`);
}

const actions = { add, list, remove };
(actions[cmd] ?? (() => { throw new Error("commands: add | list | remove"); }))()
  .catch((e) => { console.error(e.message ?? e); process.exitCode = 1; })
  .finally(() => { rl?.close(); return prisma.$disconnect(); });
