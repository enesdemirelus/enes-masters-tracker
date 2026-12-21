import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { nextCookies } from "better-auth/next-js";
import { prisma } from "@/prisma/client";

const google =
  process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET
    ? {
        google: {
          clientId: process.env.GOOGLE_CLIENT_ID,
          clientSecret: process.env.GOOGLE_CLIENT_SECRET,
          // Google may only sign in an account that already exists (matched by
          // email); it never creates one.
          disableImplicitSignUp: true,
        },
      }
    : undefined;

/**
 * Better Auth — users live in our own SQLite DB (user/session/account tables).
 * Public sign-up is off: accounts are created with `npm run user:add`.
 */
export const auth = betterAuth({
  database: prismaAdapter(prisma, { provider: "sqlite" }),
  emailAndPassword: { enabled: true, disableSignUp: true },
  socialProviders: google,
  account: { accountLinking: { enabled: true, trustedProviders: ["google"] } },
  session: { expiresIn: 60 * 60 * 24 * 30, updateAge: 60 * 60 * 24 },
  // Brute-force protection on sign-in (on in every env, not just production).
  rateLimit: { enabled: true, window: 60, max: 30 },
  // BETTER_AUTH_URL is always trusted; extra origins (comma-separated) via TRUSTED_ORIGINS.
  trustedOrigins: [
    "http://localhost:3000",
    "http://127.0.0.1:3000",
    ...(process.env.TRUSTED_ORIGINS ?? "").split(",").map((o) => o.trim()).filter(Boolean),
  ],
  telemetry: { enabled: false },
  plugins: [nextCookies()],
});

export const googleEnabled = Boolean(google);
