import { PrismaClient } from "@prisma/client";
import { hash } from "bcryptjs";
import { PERMISSION_CODES } from "../src/lib/rbac/permissions";
import { ROLE_SEEDS } from "./role-seeds";

const prisma = new PrismaClient();

async function main() {
  console.log("Seeding permissions...");
  for (const code of PERMISSION_CODES) {
    await prisma.permission.upsert({
      where: { code },
      update: {},
      create: { code },
    });
  }

  console.log("Seeding roles...");
  for (const seed of ROLE_SEEDS) {
    const role = await prisma.role.upsert({
      where: { name: seed.name },
      update: { description: seed.description },
      create: {
        name: seed.name,
        description: seed.description,
        isSystem: true,
      },
    });

    const permissions = await prisma.permission.findMany({
      where: { code: { in: seed.permissions } },
      select: { id: true },
    });

    for (const permission of permissions) {
      await prisma.rolePermission.upsert({
        where: {
          roleId_permissionId: {
            roleId: role.id,
            permissionId: permission.id,
          },
        },
        update: {},
        create: {
          roleId: role.id,
          permissionId: permission.id,
        },
      });
    }
  }

  const adminEmail = (process.env.SEED_ADMIN_EMAIL ?? "admin@amsbox.local").toLowerCase();
  const adminPassword = process.env.SEED_ADMIN_PASSWORD ?? "ChangeMe123!";

  console.log(`Seeding admin user ${adminEmail}...`);
  const superAdminRole = await prisma.role.findUniqueOrThrow({
    where: { name: "super_admin" },
  });

  const passwordHash = await hash(adminPassword, 12);
  const admin = await prisma.user.upsert({
    where: { email: adminEmail },
    update: { passwordHash, isActive: true },
    create: {
      email: adminEmail,
      name: "System Admin",
      passwordHash,
      isActive: true,
    },
  });

  await prisma.userRole.upsert({
    where: {
      userId_roleId: { userId: admin.id, roleId: superAdminRole.id },
    },
    update: {},
    create: { userId: admin.id, roleId: superAdminRole.id },
  });

  console.log("Seed complete.");
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
