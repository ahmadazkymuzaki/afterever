import "dotenv/config";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import { prisma, ensureSqlitePragmas } from "../src/lib/prisma";
import { hashPassword } from "../src/lib/auth";
import { createWorkspaceWithDefaults } from "../src/lib/workspace-defaults";
import { removeModuleTransaction, syncModuleTransaction } from "../src/lib/finance-sync";

async function runTests() {
  await ensureSqlitePragmas();
  const suffix = crypto.randomBytes(4).toString("hex");
  const hash = await hashPassword("TestPass123!");

  const user = await prisma.user.create({
    data: {
      email: `phase34-${suffix}@test.everafter.id`,
      name: "Test Phase 3-4",
      passwordHash: hash,
    },
  });

  const { workspace } = await createWorkspaceWithDefaults(user.id, {
    partner1Name: "Rama",
    partner2Name: "Shinta",
    weddingDate: "2027-09-20",
    registrationType: "KUA",
    estimatedGuests: 250,
    totalBudget: 150_000_000,
    currentSavings: 20_000_000,
    monthlySavingsTarget: 10_000_000,
  });

  try {
    // 1. Checklist Task CRUD + completion timestamp
    const cat = await prisma.taskCategory.create({
      data: {
        workspaceId: workspace.id,
        name: "Adat Siraman",
        slug: `adat-siraman-${suffix}`,
        sortOrder: 99,
      },
    });

    const task = await prisma.task.create({
      data: {
        workspaceId: workspace.id,
        categoryId: cat.id,
        title: "Siapkan perlengkapan siraman",
        priority: "HIGH",
        status: "TODO",
      },
    });
    const doneTask = await prisma.task.update({
      where: { id: task.id },
      data: { status: "DONE", completedAt: new Date() },
    });
    assert.ok(doneTask.completedAt, "Completed task should have completedAt");
    console.log("PASS: Checklist category & task CRUD + completedAt");

    // 2. Event CRUD
    const event = await prisma.weddingEvent.create({
      data: {
        workspaceId: workspace.id,
        title: "Meeting Dekorasi",
        eventType: "VENDOR_MEETING",
        startAt: new Date("2027-06-01T10:00:00Z"),
      },
    });
    const updatedEvent = await prisma.weddingEvent.update({
      where: { id: event.id },
      data: { status: "COMPLETED" },
    });
    assert.equal(updatedEvent.status, "COMPLETED");
    await prisma.weddingEvent.delete({ where: { id: event.id } });
    console.log("PASS: Calendar & Timeline event CRUD");

    // 3. Budget category & integer IDR transaction calculation
    const venueCat = await prisma.budgetCategory.findUniqueOrThrow({
      where: { workspaceId_slug: { workspaceId: workspace.id, slug: "venue" } },
    });
    const tx1 = await prisma.transaction.create({
      data: {
        workspaceId: workspace.id,
        budgetCategoryId: venueCat.id,
        type: "EXPENSE",
        paymentType: "DP",
        paymentStatus: "PAID",
        title: "DP Gedung",
        amount: 25_000_000,
      },
    });
    assert.equal(tx1.amount, 25_000_000);
    console.log("PASS: Budget category & integer IDR transaction");

    // 4. Savings contribution transactional sum updates on create and delete
    const goal = await prisma.savingsGoal.findUniqueOrThrow({
      where: { workspaceId: workspace.id },
    });
    assert.equal(goal.currentAmount, 20_000_000);

    const addedGoal = await prisma.$transaction(async (tx) => {
      await tx.savingsContribution.create({
        data: {
          workspaceId: workspace.id,
          savingsGoalId: goal.id,
          userId: user.id,
          contributor: "Rama",
          amount: 15_000_000,
        },
      });
      const agg = await tx.savingsContribution.aggregate({
        where: { savingsGoalId: goal.id },
        _sum: { amount: true },
      });
      return tx.savingsGoal.update({
        where: { id: goal.id },
        data: { currentAmount: agg._sum.amount ?? 0 },
      });
    });
    assert.equal(addedGoal.currentAmount, 35_000_000);

    const extraContrib = await prisma.savingsContribution.findFirstOrThrow({
      where: { savingsGoalId: goal.id, amount: 15_000_000 },
    });
    const afterDeleteGoal = await prisma.$transaction(async (tx) => {
      await tx.savingsContribution.delete({ where: { id: extraContrib.id } });
      const agg = await tx.savingsContribution.aggregate({
        where: { savingsGoalId: goal.id },
        _sum: { amount: true },
      });
      return tx.savingsGoal.update({
        where: { id: goal.id },
        data: { currentAmount: agg._sum.amount ?? 0 },
      });
    });
    assert.equal(afterDeleteGoal.currentAmount, 20_000_000);
    console.log("PASS: Savings contribution transactional sum on create & delete");

    // 5. Mahar transactional budget sync (no duplicates + update + removal)
    const dowry = await prisma.dowry.findUniqueOrThrow({
      where: { workspaceId: workspace.id },
    });
    const maharItem = await prisma.$transaction(async (tx) => {
      const created = await tx.dowryItem.create({
        data: {
          workspaceId: workspace.id,
          dowryId: dowry.id,
          name: "Emas Antam 10g",
          category: "GOLD",
          goldWeightGrams: 10,
          estimatedPrice: 15_000_000,
          actualPrice: 15_500_000,
          purchaseStatus: "PURCHASED",
          syncToBudget: true,
        },
      });
      await syncModuleTransaction(tx, {
        workspaceId: workspace.id,
        sourceModule: "MAHAR",
        sourceItemId: created.id,
        categorySlug: "mahar",
        title: `Mahar: ${created.name}`,
        amount: created.actualPrice,
        enabled: true,
      });
      // Call sync again to prove zero duplicates!
      await syncModuleTransaction(tx, {
        workspaceId: workspace.id,
        sourceModule: "MAHAR",
        sourceItemId: created.id,
        categorySlug: "mahar",
        title: `Mahar: ${created.name}`,
        amount: 16_000_000,
        enabled: true,
      });
      return created;
    });

    const maharTxs = await prisma.transaction.findMany({
      where: {
        workspaceId: workspace.id,
        sourceModule: "MAHAR",
        sourceItemId: maharItem.id,
      },
    });
    assert.equal(maharTxs.length, 1, "Re-sync must never create duplicate transactions");
    assert.equal(maharTxs[0]?.amount, 16_000_000, "Sync should update existing transaction amount");

    await prisma.$transaction(async (tx) => {
      await removeModuleTransaction(tx, workspace.id, "MAHAR", maharItem.id);
    });
    const afterRemoveMahar = await prisma.transaction.count({
      where: {
        workspaceId: workspace.id,
        sourceModule: "MAHAR",
        sourceItemId: maharItem.id,
      },
    });
    assert.equal(afterRemoveMahar, 0, "Disabling sync or deleting item removes linked tx");

    // 6. Seserahan transactional budget sync
    const hantaran = await prisma.hantaran.findUniqueOrThrow({
      where: { workspaceId: workspace.id },
    });
    const seserahanItem = await prisma.$transaction(async (tx) => {
      const created = await tx.hantaranItem.create({
        data: {
          workspaceId: workspace.id,
          hantaranId: hantaran.id,
          name: "Paket Kosmetik",
          estimatedPrice: 2_000_000,
          actualPrice: 1_850_000,
          purchaseStatus: "PURCHASED",
          syncToBudget: true,
        },
      });
      await syncModuleTransaction(tx, {
        workspaceId: workspace.id,
        sourceModule: "SESERAHAN",
        sourceItemId: created.id,
        categorySlug: "seserahan",
        title: `Seserahan: ${created.name}`,
        amount: created.actualPrice,
        enabled: true,
      });
      return created;
    });

    const seserahanTxs = await prisma.transaction.findMany({
      where: {
        workspaceId: workspace.id,
        sourceModule: "SESERAHAN",
        sourceItemId: seserahanItem.id,
      },
    });
    assert.equal(seserahanTxs.length, 1);
    assert.equal(seserahanTxs[0]?.amount, 1_850_000);
    console.log("PASS: Mahar & Seserahan transactional budget sync without duplicates");

    console.log("\nALL PHASE 3 & 4 TESTS PASSED!");
  } finally {
    await prisma.weddingWorkspace.delete({ where: { id: workspace.id } });
    await prisma.user.delete({ where: { id: user.id } });
    await prisma.$disconnect();
  }
}

runTests().catch((err) => {
  console.error("TEST FAILED:", err);
  process.exit(1);
});
