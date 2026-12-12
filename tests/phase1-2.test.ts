import "dotenv/config";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import { prisma, ensureSqlitePragmas } from "../src/lib/prisma";
import {
  AuthorizationError,
  assertWorkspaceAccess,
  consumeAuthToken,
  createAuthToken,
  generateSecureToken,
  getUserFromSessionToken,
  hashPassword,
  hashToken,
  verifyPassword,
} from "../src/lib/auth";
import { createWorkspaceWithDefaults } from "../src/lib/workspace-defaults";
import { FileValidationError, validateUploadFile } from "../src/lib/storage";

async function runTests() {
  await ensureSqlitePragmas();

  // 1. SQLite PRAGMA checks
  const fkRes = await prisma.$queryRawUnsafe<{ foreign_keys: number }[]>(
    "PRAGMA foreign_keys;"
  );
  assert.equal(Number(fkRes[0]?.foreign_keys), 1, "SQLite foreign_keys must be ON");

  const journalRes = await prisma.$queryRawUnsafe<{ journal_mode: string }[]>(
    "PRAGMA journal_mode;"
  );
  assert.equal(
    journalRes[0]?.journal_mode?.toLowerCase(),
    "wal",
    "SQLite journal_mode must be WAL"
  );
  console.log("PASS: SQLite PRAGMA foreign_keys=ON & journal_mode=WAL");

  // 2. Seeded demo data check
  const demoWorkspace = await prisma.weddingWorkspace.findUnique({
    where: { slug: "ahmad-nadia" },
    include: { weddingProfile: true, members: true },
  });
  assert.ok(demoWorkspace, "Demo workspace ahmad-nadia must exist");
  assert.equal(demoWorkspace.members.length, 2, "Demo couple must have 2 members");
  assert.ok(demoWorkspace.weddingProfile, "Demo wedding profile must exist");
  console.log("PASS: Seeded demo workspace & couple data verified");

  // 3. Password hashing & session token verification
  const testRunId = crypto.randomBytes(4).toString("hex");
  const ownerEmail = `owner-${testRunId}@test.everafter.id`;
  const partnerEmail = `partner-${testRunId}@test.everafter.id`;
  const outsiderEmail = `outsider-${testRunId}@test.everafter.id`;

  const createdUserIds: string[] = [];
  const createdWorkspaceIds: string[] = [];

  try {
    const hash = await hashPassword("SecretPass123!");
    assert.equal(await verifyPassword("SecretPass123!", hash), true);
    assert.equal(await verifyPassword("WrongPass!", hash), false);

    const owner = await prisma.user.create({
      data: {
        email: ownerEmail,
        name: "Test Owner",
        passwordHash: hash,
      },
    });
    createdUserIds.push(owner.id);

    const partner = await prisma.user.create({
      data: {
        email: partnerEmail,
        name: "Test Partner",
        passwordHash: hash,
      },
    });
    createdUserIds.push(partner.id);

    const outsider = await prisma.user.create({
      data: {
        email: outsiderEmail,
        name: "Test Outsider",
        passwordHash: hash,
      },
    });
    createdUserIds.push(outsider.id);

    // Session lifecycle via token lookup
    const rawSession = generateSecureToken(32);
    await prisma.accountSession.create({
      data: {
        userId: owner.id,
        tokenHash: hashToken(rawSession),
        expiresAt: new Date(Date.now() + 60_000),
      },
    });

    const loadedUser = await getUserFromSessionToken(rawSession);
    assert.equal(loadedUser?.id, owner.id, "Session token should resolve owner user");
    console.log("PASS: Password hashing & session resolution");

    // 4. Password reset token invalidates old sessions
    const { rawToken: resetToken } = await createAuthToken(
      owner.id,
      "PASSWORD_RESET",
      15
    );
    const consumed = await consumeAuthToken(resetToken, "PASSWORD_RESET");
    assert.equal(consumed?.userId, owner.id, "Reset token should be consumed");
    const reused = await consumeAuthToken(resetToken, "PASSWORD_RESET");
    assert.equal(reused, null, "Reset token cannot be reused");

    const newHash = await hashPassword("NewSecretPass456!");
    await prisma.$transaction([
      prisma.user.update({
        where: { id: owner.id },
        data: { passwordHash: newHash },
      }),
      prisma.accountSession.deleteMany({ where: { userId: owner.id } }),
    ]);
    assert.equal(
      await getUserFromSessionToken(rawSession),
      null,
      "Old sessions must be invalidated after password reset"
    );
    console.log("PASS: Password reset token single-use & session invalidation");

    // 5. Onboarding transactional workspace creation
    const { workspace } = await createWorkspaceWithDefaults(owner.id, {
      partner1Name: "Budi",
      partner2Name: "Sari",
      weddingDate: "2027-08-15",
      venueName: "Balai Kartini",
      city: "Jakarta",
      registrationType: "KUA",
      estimatedGuests: 300,
      totalBudget: 200_000_000,
      currentSavings: 50_000_000,
      monthlySavingsTarget: 10_000_000,
    });
    createdWorkspaceIds.push(workspace.id);

    const [
      taskCatCount,
      taskCount,
      eventCount,
      budgetCatCount,
      docCount,
      tplCount,
      savingsGoal,
    ] = await Promise.all([
      prisma.taskCategory.count({ where: { workspaceId: workspace.id } }),
      prisma.task.count({ where: { workspaceId: workspace.id } }),
      prisma.weddingEvent.count({ where: { workspaceId: workspace.id } }),
      prisma.budgetCategory.count({ where: { workspaceId: workspace.id } }),
      prisma.weddingDocument.count({ where: { workspaceId: workspace.id } }),
      prisma.invitationMessageTemplate.count({
        where: { workspaceId: workspace.id },
      }),
      prisma.savingsGoal.findUnique({ where: { workspaceId: workspace.id } }),
    ]);

    assert.equal(taskCatCount, 22, "Should initialize 22 task categories");
    assert.ok(taskCount >= 15, "Should generate recommended tasks");
    assert.ok(eventCount >= 4, "Should generate recommended milestones");
    assert.equal(budgetCatCount, 18, "Should initialize 18 budget categories");
    assert.ok(docCount >= 6, "Should generate KUA checklist documents");
    assert.equal(tplCount, 3, "Should initialize 3 WhatsApp message templates");
    assert.equal(savingsGoal?.currentAmount, 50_000_000);
    console.log("PASS: Onboarding defaults transaction verified");

    // 6. Partner invitation & membership + Workspace isolation
    const inviteToken = generateSecureToken(16);
    const inv = await prisma.workspaceInvitation.create({
      data: {
        workspaceId: workspace.id,
        email: partnerEmail,
        role: "PARTNER",
        token: inviteToken,
        status: "PENDING",
        invitedById: owner.id,
        expiresAt: new Date(Date.now() + 86_400_000),
      },
    });

    await prisma.$transaction([
      prisma.workspaceMember.create({
        data: {
          workspaceId: workspace.id,
          userId: partner.id,
          role: "PARTNER",
        },
      }),
      prisma.workspaceInvitation.update({
        where: { id: inv.id },
        data: { status: "ACCEPTED", acceptedAt: new Date() },
      }),
    ]);

    const partnerMembership = await assertWorkspaceAccess(partner.id, workspace.id);
    assert.equal(partnerMembership.role, "PARTNER");

    await assert.rejects(
      () => assertWorkspaceAccess(outsider.id, workspace.id),
      (err: unknown) => err instanceof AuthorizationError && err.status === 403
    );
    console.log("PASS: Partner invitation & strict workspace isolation verified");

    // 7. Storage validation checks
    const validPng = validateUploadFile({
      mimeType: "image/png",
      sizeBytes: 1024 * 200,
      module: "PROFILE",
    });
    assert.equal(validPng.ext, ".png");

    const validPdf = validateUploadFile({
      mimeType: "application/pdf",
      sizeBytes: 1024 * 500,
      module: "DOCUMENT",
    });
    assert.equal(validPdf.ext, ".pdf");

    assert.throws(
      () =>
        validateUploadFile({
          mimeType: "application/x-msdownload",
          sizeBytes: 1024,
          module: "DOCUMENT",
        }),
      (err: unknown) => err instanceof FileValidationError
    );
    assert.throws(
      () =>
        validateUploadFile({
          mimeType: "image/png",
          sizeBytes: 10 * 1024 * 1024, // > 5MB image limit
          module: "PROFILE",
        }),
      (err: unknown) => err instanceof FileValidationError
    );
    console.log("PASS: File upload MIME & size validation verified");

    console.log("\nALL PHASE 1 & 2 TESTS PASSED!");
  } finally {
    if (createdWorkspaceIds.length > 0) {
      await prisma.weddingWorkspace.deleteMany({
        where: { id: { in: createdWorkspaceIds } },
      });
    }
    if (createdUserIds.length > 0) {
      await prisma.user.deleteMany({
        where: { id: { in: createdUserIds } },
      });
    }
    await prisma.$disconnect();
  }
}

runTests().catch((err) => {
  console.error("TEST FAILED:", err);
  process.exit(1);
});
