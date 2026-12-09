/**
 * Seed script: creates one ADMIN user and one MEMBER user.
 * Run with: npx prisma db seed
 *
 * Reads ADMIN_EMAIL and ADMIN_PASSWORD from the environment (.env).
 * The admin password is never logged. The MEMBER password is random and
 * printed ONCE so you can test the restricted role.
 */
import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import { randomBytes } from "node:crypto";

const prisma = new PrismaClient();

async function main() {
  const adminEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const adminPassword = process.env.ADMIN_PASSWORD;

  if (!adminEmail || !adminPassword) {
    throw new Error("ADMIN_EMAIL and ADMIN_PASSWORD must be set in the environment before seeding.");
  }
  if (adminPassword.length < 12) {
    throw new Error("ADMIN_PASSWORD must be at least 12 characters.");
  }

  const adminHash = await bcrypt.hash(adminPassword, 12);
  await prisma.user.upsert({
    where: { email: adminEmail },
    create: { name: "Admin", email: adminEmail, passwordHash: adminHash, role: "ADMIN" },
    update: { passwordHash: adminHash, role: "ADMIN" },
  });
  console.log(`✔ Admin user ready: ${adminEmail}`);

  const memberEmail = `sales@${adminEmail.split("@")[1] ?? "example.com"}`;
  const existingMember = await prisma.user.findUnique({ where: { email: memberEmail } });
  if (existingMember) {
    console.log(`✔ Member user already exists: ${memberEmail} (password unchanged)`);
  } else {
    const memberPassword = randomBytes(12).toString("base64url");
    await prisma.user.create({
      data: {
        name: "Sales Team",
        email: memberEmail,
        passwordHash: await bcrypt.hash(memberPassword, 12),
        role: "MEMBER",
      },
    });
    console.log(`✔ Member user created: ${memberEmail}`);
    console.log(`  One-time password (store it now, it will not be shown again): ${memberPassword}`);
  }
}

main()
  .catch((err) => {
    console.error("Seed failed:", err instanceof Error ? err.message : err);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
