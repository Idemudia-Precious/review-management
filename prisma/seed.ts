import bcrypt from "bcryptjs";
import { PrismaClient } from "@prisma/client";

// Load .env when run directly (Prisma CLI does this itself; tsx does not).
try {
  process.loadEnvFile();
} catch {
  // No .env file: rely on the shell environment.
}

const db = new PrismaClient();

async function main() {
  const email = (process.env.SEED_ADMIN_EMAIL ?? "").toLowerCase().trim();
  const password = process.env.SEED_ADMIN_PASSWORD ?? "";
  const name = process.env.SEED_ADMIN_NAME ?? "Admin";
  if (!email || password.length < 8) {
    throw new Error("Set SEED_ADMIN_EMAIL and SEED_ADMIN_PASSWORD (8+ chars) before seeding.");
  }

  await db.settings.upsert({ where: { id: "global" }, update: {}, create: { id: "global", attendeeCap: 8 } });

  const admin = await db.user.upsert({
    where: { email },
    update: { role: "ADMIN", active: true },
    create: { email, name, role: "ADMIN", passwordHash: await bcrypt.hash(password, 12) },
  });
  console.log(`Admin ready: ${admin.email}`);
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(() => db.$disconnect());
