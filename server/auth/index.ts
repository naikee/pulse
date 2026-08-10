import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { twoFactor } from "better-auth/plugins";
import { nextCookies } from "better-auth/next-js";
import { db } from "@/server/db/prisma";
import { sendEmail } from "@/emails/send";
import { verificationEmailHtml, resetPasswordEmailHtml } from "@/emails/templates/auth";

export const auth = betterAuth({
  baseURL: process.env.BETTER_AUTH_URL ?? process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000",
  secret: process.env.BETTER_AUTH_SECRET,
  database: prismaAdapter(db, { provider: "postgresql" }),

  emailAndPassword: {
    enabled: true,
    requireEmailVerification: process.env.AUTH_REQUIRE_EMAIL_VERIFICATION !== "false",
    autoSignIn: true,
    minPasswordLength: 8,
    maxPasswordLength: 128,
    resetPasswordTokenExpiresIn: 3600,
    sendResetPassword: async ({ user, url }) => {
      await sendEmail({
        to: user.email ?? "",
        subject: "Reset your Pulse password",
        html: resetPasswordEmailHtml({ url, name: user.name ?? "" }),
      });
    },
  },

  emailVerification: {
    sendOnSignUp: true,
    autoSignInAfterVerification: true,
    expiresIn: 3600,
    sendVerificationEmail: async ({ user, url }) => {
      await sendEmail({
        to: user.email ?? "",
        subject: "Verify your Pulse email",
        html: verificationEmailHtml({ url, name: user.name ?? "" }),
      });
    },
  },

  socialProviders: {
    google:
      process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET
        ? { clientId: process.env.GOOGLE_CLIENT_ID, clientSecret: process.env.GOOGLE_CLIENT_SECRET }
        : undefined,
    github:
      process.env.GITHUB_CLIENT_ID && process.env.GITHUB_CLIENT_SECRET
        ? { clientId: process.env.GITHUB_CLIENT_ID, clientSecret: process.env.GITHUB_CLIENT_SECRET }
        : undefined,
  },

  plugins: [
    twoFactor({
      backupCodeOptions: { amount: 10 },
      onTwoFactorEnable: async ({ userId }: { userId: string }) => {
        await db.auditLog.create({
          data: { actorId: userId, action: "auth.mfa_enabled" },
        });
      },
      onTwoFactorDisable: async ({ userId }: { userId: string }) => {
        await db.auditLog.create({
          data: { actorId: userId, action: "auth.mfa_disabled" },
        });
      },
    }),
    // Cookie integration plugin must be last so its after-hooks forward Set-Cookie
    nextCookies(),
  ],

  session: {
    expiresIn: 60 * 60 * 24 * 7, // 7 days
    updateAge: 60 * 60 * 24, // refresh every 24h of activity
    cookieCache: { enabled: true, maxAge: 5 * 60 },
  },

  user: {
    additionalFields: {
      role: { type: "string", defaultValue: "USER", required: false, input: false },
    },
  },

  databaseHooks: {
    user: {
      create: {
        after: async (user) => {
          await createProfileForUser(user);
        },
      },
    },
  },

  trustedOrigins: [process.env.NEXT_PUBLIC_APP_URL].filter(Boolean) as string[],

  rateLimit: {
    enabled: true,
    window: 60,
    max: 100,
  },

  advanced: {
    cookiePrefix: "pulse",
    useSecureCookies: process.env.NODE_ENV === "production",
    defaultCookieAttributes: {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
    },
  },
});

/** Derive a unique username for a new account from their name/email. */
async function createProfileForUser(user: { id: string; name?: string | null; email?: string | null }) {
  const base = slugifyUsername(user.name ?? user.email?.split("@")[0] ?? "user");
  let username = base;
  for (let attempt = 0; attempt < 5; attempt++) {
    const exists = await db.profile.findUnique({ where: { username }, select: { id: true } });
    if (!exists) break;
    username = `${base}${Math.floor(100 + Math.random() * 900)}`;
  }
  await db.profile.create({
    data: {
      userId: user.id,
      username,
      displayName: user.name?.trim() || username,
    },
  });
}

function slugifyUsername(input: string): string {
  return (
    input
      .toLowerCase()
      .replace(/[^a-z0-9_]/g, "")
      .replace(/^_+|_+$/g, "")
      .slice(0, 20) || "user"
  );
}

export type Session = typeof auth.$Infer.Session;
