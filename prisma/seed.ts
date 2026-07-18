/**
 * This seed file provisions a realistic demo dataset for local learning.
 * It is called by `package.json#db:seed`, creates the users that
 * `src/services/authService.ts` expects, and fills the core billing and
 * onboarding models defined in `prisma/schema.prisma`.
 *
 * A junior engineer often seeds only happy-path rows and misses the
 * delinquent/past-due states that business logic actually needs.
 */

import bcrypt from "bcryptjs";
import { addDays, subDays } from "date-fns";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  const password = process.env.DEMO_PASSWORD ?? "ChangeMe123!";
  const passwordHash = await bcrypt.hash(password, 10);

  const admin = await prisma.user.upsert({
    where: { email: "admin@opspilot.dev" },
    update: {},
    create: {
      email: "admin@opspilot.dev",
      fullName: "Avery Admin",
      passwordHash,
      role: "PLATFORM_ADMIN",
    },
  });

  const analyst = await prisma.user.upsert({
    where: { email: "billing@opspilot.dev" },
    update: {},
    create: {
      email: "billing@opspilot.dev",
      fullName: "Billie Billing",
      passwordHash,
      role: "BILLING_MANAGER",
    },
  });

  const employee = await prisma.user.upsert({
    where: { email: "newhire@opspilot.dev" },
    update: {},
    create: {
      email: "newhire@opspilot.dev",
      fullName: "Nico Newhire",
      passwordHash,
      role: "EMPLOYEE",
    },
  });

  const plan = await prisma.billingPlan.upsert({
    where: { code: "growth" },
    update: {},
    create: {
      code: "growth",
      name: "Growth",
      basePriceCents: 19900,
      includedSeats: 25,
      includedUsageUnits: 5000,
    },
  });

  const account = await prisma.account.create({
    data: {
      name: "Northwind Labs",
      state: "ACTIVE",
      billingEmail: "finance@northwind.example",
      activePlan: { connect: { id: plan.id } },
      subscriptions: {
        create: {
          planId: plan.id,
          status: "ACTIVE",
          seatCount: 18,
          usageLimit: 5000,
          currentPeriodStart: subDays(new Date(), 10),
          currentPeriodEnd: addDays(new Date(), 20),
        },
      },
      invoices: {
        create: {
          status: "OPEN",
          periodStart: subDays(new Date(), 30),
          periodEnd: new Date(),
          subtotalCents: 19900,
          discountCents: 0,
          totalCents: 19900,
          dueDate: addDays(new Date(), 15),
          issuedAt: new Date(),
        },
      },
    },
  });

  const profile = await prisma.employeeProfile.create({
    data: {
      userId: employee.id,
      managerName: "Jamie Manager",
      department: "Operations",
      title: "Operations Analyst",
      startDate: addDays(new Date(), 7),
      stage: "PREBOARDING",
      onboardingTasks: {
        createMany: {
          data: [
            {
              title: "Sign offer packet",
              ownerRole: "EMPLOYEE",
              dueDate: addDays(new Date(), 2),
              status: "NOT_STARTED",
              requiredForStage: "PREBOARDING",
            },
            {
              title: "Prepare laptop",
              ownerRole: "IT_SUPPORT",
              dueDate: addDays(new Date(), 5),
              status: "NOT_STARTED",
              requiredForStage: "ORIENTATION",
            },
          ],
        },
      },
      equipmentRequests: {
        create: {
          itemName: "MacBook Pro",
          justification: "Default laptop for analysts",
          status: "REQUESTED",
        },
      },
    },
  });

  await prisma.auditLog.createMany({
    data: [
      {
        actorUserId: admin.id,
        action: "seeded.account",
        entityType: "Account",
        entityId: account.id,
        summary: "Created sample billing account",
      },
      {
        actorUserId: analyst.id,
        action: "seeded.employeeProfile",
        entityType: "EmployeeProfile",
        entityId: profile.id,
        summary: "Created sample onboarding profile",
      },
    ],
  });
}

main()
  .then(async () => prisma.$disconnect())
  .catch(async (error) => {
    console.error(error);
    await prisma.$disconnect();
    process.exit(1);
  });
