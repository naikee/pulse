import { hashPassword } from "better-auth/crypto";
import { db } from "@/server/db/prisma";

/**
 * Demo users for local development. Passwords are hashed with Better Auth's
 * scrypt hasher (the same format the credential provider verifies against).
 *
 * Login credentials:
 *   admin@pulse.app     / Password123!   (ADMIN)
 *   moderator@pulse.app / Password123!   (MODERATOR)
 *   alice@pulse.app     / Password123!   (USER)
 *   bob@pulse.app       / Password123!   (USER)
 *
 * Run with: npm run db:seed
 */
const DEMO_PASSWORD = "Password123!";

interface DemoUser {
  email: string;
  name: string;
  username: string;
  displayName: string;
  role: "ADMIN" | "MODERATOR" | "USER";
  isVerified: boolean;
  bio?: string;
}

const DEMO_USERS: DemoUser[] = [
  {
    email: "admin@pulse.app",
    name: "Pulse Admin",
    username: "pulseadmin",
    displayName: "Pulse Admin",
    role: "ADMIN",
    isVerified: true,
    bio: "Platform administrator",
  },
  {
    email: "moderator@pulse.app",
    name: "Pulse Moderator",
    username: "pulsemoderator",
    displayName: "Pulse Moderator",
    role: "MODERATOR",
    isVerified: true,
    bio: "Community moderator",
  },
  {
    email: "alice@pulse.app",
    name: "Alice Johnson",
    username: "alice",
    displayName: "Alice",
    role: "USER",
    isVerified: true,
    bio: "Loves coffee and open source",
  },
  {
    email: "bob@pulse.app",
    name: "Bob Smith",
    username: "bob",
    displayName: "Bob",
    role: "USER",
    isVerified: false,
    bio: "Just here for the memes",
  },
];

async function main() {
  const passwordHash = await hashPassword(DEMO_PASSWORD);

  for (const u of DEMO_USERS) {
    await db.$transaction(async (tx) => {
      const user = await tx.user.upsert({
        where: { email: u.email },
        create: {
          email: u.email,
          name: u.name,
          emailVerified: true,
          role: u.role,
        },
        update: { name: u.name, role: u.role },
        select: { id: true },
      });

      await tx.profile.upsert({
        where: { userId: user.id },
        create: {
          userId: user.id,
          username: u.username,
          displayName: u.displayName,
          bio: u.bio,
          isVerified: u.isVerified,
        },
        update: { displayName: u.displayName, bio: u.bio, isVerified: u.isVerified },
      });

      await tx.account.upsert({
        where: { providerId_accountId: { providerId: "credential", accountId: user.id } },
        create: {
          userId: user.id,
          providerId: "credential",
          accountId: user.id,
          password: passwordHash,
        },
        update: { password: passwordHash },
      });
    });

    console.log(`  ✔ ${u.email.padEnd(26)} ${u.role.padEnd(9)} @${u.username}`);
  }

  console.log(`\nDemo password for all users: ${DEMO_PASSWORD}`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await db.$disconnect();
  });
