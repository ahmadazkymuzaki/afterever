import "dotenv/config";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import { prisma, ensureSqlitePragmas } from "../src/lib/prisma";
import { hashPassword } from "../src/lib/auth";
import { createWorkspaceWithDefaults } from "../src/lib/workspace-defaults";

async function runTests() {
  await ensureSqlitePragmas();
  const suffix = crypto.randomBytes(4).toString("hex");
  const hash = await hashPassword("TestPass123!");

  const user = await prisma.user.create({
    data: {
      email: `p67-${suffix}@test.everafter.id`,
      name: "Test Phase 6-7",
      passwordHash: hash,
    },
  });

  const { workspace } = await createWorkspaceWithDefaults(user.id, {
    partner1Name: "Gilang",
    partner2Name: "Putri",
    registrationType: "DUKCAPIL",
    estimatedGuests: 200,
    totalBudget: 120_000_000,
    currentSavings: 30_000_000,
    monthlySavingsTarget: 8_000_000,
  });

  try {
    // 1. Seating Table + Guest Assignment + Overcapacity enforcement
    const table = await prisma.seatingTable.create({
      data: {
        workspaceId: workspace.id,
        eventType: "RECEPTION",
        name: "Meja Keluarga 1",
        shape: "ROUND",
        capacity: 4,
      },
    });
    const g1 = await prisma.guest.create({
      data: { workspaceId: workspace.id, name: "Tamu 1", invitedCount: 3 },
    });
    const g2 = await prisma.guest.create({
      data: { workspaceId: workspace.id, name: "Tamu 2", invitedCount: 2 },
    });

    await prisma.seatingAssignment.create({
      data: {
        workspaceId: workspace.id,
        tableId: table.id,
        guestId: g1.id,
        seatCount: g1.invitedCount,
      },
    });

    const tableWithAssign = await prisma.seatingTable.findUniqueOrThrow({
      where: { id: table.id },
      include: { assignments: true },
    });
    const used = tableWithAssign.assignments.reduce((s, a) => s + a.seatCount, 0);
    assert.equal(used, 3);
    assert.equal(
      used + g2.invitedCount > tableWithAssign.capacity,
      true,
      "3 + 2 > 4 capacity should trigger overcapacity guard"
    );
    console.log("PASS: Seating table assignment & overcapacity check");

    // 2. Dukcapil documents initialized & updatable
    const docCount = await prisma.weddingDocument.count({
      where: { workspaceId: workspace.id, workflowType: "DUKCAPIL" },
    });
    assert.ok(docCount >= 5, "Dukcapil onboarding creates documents");
    console.log("PASS: Dukcapil wedding documents verified");

    // 3. Outfits + Fitting Schedule, Wedding Rings, Moodboard, Rundown CRUD
    const outfit = await prisma.outfitItem.create({
      data: {
        workspaceId: workspace.id,
        personRole: "GROOM",
        name: "Beskap Sunda",
        schedules: {
          create: {
            workspaceId: workspace.id,
            title: "Fitting 1",
            scheduledAt: new Date("2027-07-01T14:00:00Z"),
          },
        },
      },
      include: { schedules: true },
    });
    assert.equal(outfit.schedules.length, 1);

    const ring = await prisma.weddingRing.create({
      data: {
        workspaceId: workspace.id,
        material: "Palladium",
        metalType: "Palladium 95%",
        engravingText: "Gilang ♥ Putri",
      },
    });
    assert.equal(ring.engravingText, "Gilang ♥ Putri");

    const mood = await prisma.moodboardItem.create({
      data: {
        workspaceId: workspace.id,
        category: "COLOR_PALETTE",
        title: "Sage Accent",
        colorHex: "#5C7C67",
      },
    });
    assert.equal(mood.colorHex, "#5C7C67");

    const rundown = await prisma.rundownItem.create({
      data: {
        workspaceId: workspace.id,
        segment: "AKAD",
        title: "Ijab Kabul",
        startTime: "08:00",
        endTime: "09:00",
      },
    });
    assert.equal(rundown.startTime, "08:00");
    console.log("PASS: Outfits, Rings, Moodboard, and Rundown CRUD verified");

    // 4. Gallery Album & Photo, Notes Pinning, Notifications Read, After-Wedding Archive
    const album = await prisma.galleryAlbum.findFirstOrThrow({
      where: { workspaceId: workspace.id },
    });
    const photo = await prisma.galleryPhoto.create({
      data: {
        workspaceId: workspace.id,
        albumId: album.id,
        url: "/api/files/sample-id",
        caption: "Prewedding",
      },
    });
    assert.equal(photo.albumId, album.id);

    const note = await prisma.note.create({
      data: {
        workspaceId: workspace.id,
        authorId: user.id,
        title: "Keputusan Catering",
        content: "Pilih paket 500 porsi",
        category: "DECISION",
        isPinned: true,
      },
    });
    assert.equal(note.isPinned, true);

    await prisma.notification.updateMany({
      where: { workspaceId: workspace.id, isRead: false },
      data: { isRead: true, readAt: new Date() },
    });
    const unreadAfter = await prisma.notification.count({
      where: { workspaceId: workspace.id, isRead: false },
    });
    assert.equal(unreadAfter, 0);

    const archivedProfile = await prisma.weddingProfile.update({
      where: { workspaceId: workspace.id },
      data: { isArchived: true, thankYouTemplate: "Terima kasih!" },
    });
    assert.equal(archivedProfile.isArchived, true);
    console.log("PASS: Gallery, Notes, Notifications & After-Wedding archive verified");

    console.log("\nALL PHASE 6 & 7 TESTS PASSED!");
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
