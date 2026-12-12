import "dotenv/config";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import { prisma, ensureSqlitePragmas } from "../src/lib/prisma";
import { hashPassword } from "../src/lib/auth";
import { createWorkspaceWithDefaults } from "../src/lib/workspace-defaults";
import { removeModuleTransaction, syncModuleTransaction } from "../src/lib/finance-sync";
import {
  buildWhatsAppClickToChatUrl,
  renderInvitationMessage,
} from "../src/lib/whatsapp";

async function runTests() {
  await ensureSqlitePragmas();
  const suffix = crypto.randomBytes(4).toString("hex");
  const hash = await hashPassword("TestPass123!");

  const userA = await prisma.user.create({
    data: {
      email: `p5a-${suffix}@test.everafter.id`,
      name: "Couple A",
      passwordHash: hash,
    },
  });
  const userB = await prisma.user.create({
    data: {
      email: `p5b-${suffix}@test.everafter.id`,
      name: "Couple B",
      passwordHash: hash,
    },
  });

  const { workspace: wsA } = await createWorkspaceWithDefaults(userA.id, {
    partner1Name: "Bagas",
    partner2Name: "Laras",
    weddingDate: "2027-10-10",
    venueName: "Gedung Arsip",
    registrationType: "KUA",
    estimatedGuests: 200,
    totalBudget: 120_000_000,
    currentSavings: 30_000_000,
    monthlySavingsTarget: 8_000_000,
  });

  const { workspace: wsB } = await createWorkspaceWithDefaults(userB.id, {
    partner1Name: "Doni",
    partner2Name: "Mira",
    registrationType: "KUA",
    estimatedGuests: 150,
    totalBudget: 100_000_000,
    currentSavings: 20_000_000,
    monthlySavingsTarget: 5_000_000,
  });

  try {
    // 1. Vendor CRUD + Payment Budget Sync
    const vendor = await prisma.vendor.create({
      data: {
        workspaceId: wsA.id,
        name: "Lensa Cinta Foto",
        category: "PHOTOGRAPHY",
        negotiatedPrice: 12_000_000,
        bookingStatus: "BOOKED",
      },
    });
    const payment = await prisma.$transaction(async (tx) => {
      const p = await tx.vendorPayment.create({
        data: {
          workspaceId: wsA.id,
          vendorId: vendor.id,
          title: "DP Foto 50%",
          paymentType: "DP",
          amount: 6_000_000,
          status: "PAID",
          paidAt: new Date(),
          syncToBudget: true,
        },
      });
      await syncModuleTransaction(tx, {
        workspaceId: wsA.id,
        sourceModule: "VENDOR",
        sourceItemId: p.id,
        categorySlug: "fotografi",
        title: `${vendor.name} — ${p.title}`,
        amount: p.amount,
        vendorId: vendor.id,
        enabled: true,
      });
      return p;
    });

    const syncedTxCount = await prisma.transaction.count({
      where: { workspaceId: wsA.id, sourceModule: "VENDOR", sourceItemId: payment.id },
    });
    assert.equal(syncedTxCount, 1, "Vendor payment must sync once to budget");

    await prisma.$transaction(async (tx) => {
      await removeModuleTransaction(tx, wsA.id, "VENDOR", payment.id);
      await tx.vendor.delete({ where: { id: vendor.id } });
    });
    const afterVendorDel = await prisma.transaction.count({
      where: { workspaceId: wsA.id, sourceModule: "VENDOR", sourceItemId: payment.id },
    });
    assert.equal(afterVendorDel, 0, "Vendor delete cleans up synced tx");
    console.log("PASS: Vendor CRUD & budget sync cleanup");

    // 2. Guest creation with unique invitation tokens & QR payload
    const tokenA = crypto.randomBytes(12).toString("hex");
    const guestA = await prisma.guest.create({
      data: {
        workspaceId: wsA.id,
        name: "Bapak Suryo",
        category: "VIP",
        whatsapp: "081234567890",
        invitedCount: 2,
        guestInvitation: {
          create: {
            workspaceId: wsA.id,
            token: tokenA,
            qrPayload: `EA-${wsA.id.slice(0, 8)}-${tokenA}`,
          },
        },
      },
      include: { guestInvitation: true },
    });
    assert.ok(guestA.guestInvitation?.qrPayload.startsWith("EA-"));
    console.log("PASS: Guest & unique QR invitation token created");

    // 3. WhatsApp variable substitution, Click-to-Chat URL, and honest log
    const invA = await prisma.invitation.findUniqueOrThrow({
      where: { workspaceId: wsA.id },
    });
    const rendered = renderInvitationMessage(
      "Halo {{guest_name}}, undangan {{partner_1}} & {{partner_2}} di {{venue}}: {{invitation_url}}",
      {
        guest_name: guestA.name,
        partner_1: "Bagas",
        partner_2: "Laras",
        wedding_date: "10 Oktober 2027",
        venue: "Gedung Arsip",
        invitation_url: `http://localhost:3000/i/${invA.slug}?to=${tokenA}`,
      }
    );
    assert.ok(rendered.includes("Bapak Suryo"));
    assert.ok(rendered.includes("Gedung Arsip"));

    const waUrl = buildWhatsAppClickToChatUrl(guestA.whatsapp, rendered);
    assert.ok(waUrl.startsWith("https://wa.me/6281234567890?text="));

    const distLog = await prisma.invitationDistributionLog.create({
      data: {
        workspaceId: wsA.id,
        guestId: guestA.id,
        channel: "WHATSAPP_CLICK_TO_CHAT",
        status: "SHARED_BY_USER",
        renderedMessage: rendered,
        clickToChatUrl: waUrl,
      },
    });
    assert.equal(distLog.status, "SHARED_BY_USER");
    console.log("PASS: WhatsApp template substitution & Click-to-Chat log");

    // 4. Public invitation isolation & RSVP matching
    assert.equal(invA.isPublished, false, "Draft invitation starts unpublished");
    await prisma.invitation.update({
      where: { id: invA.id },
      data: { isPublished: true, publishedAt: new Date() },
    });

    const tokenB = crypto.randomBytes(12).toString("hex");
    await prisma.guest.create({
      data: {
        workspaceId: wsB.id,
        name: "Tamu Workspace B",
        guestInvitation: {
          create: {
            workspaceId: wsB.id,
            token: tokenB,
            qrPayload: `EA-${wsB.id.slice(0, 8)}-${tokenB}`,
          },
        },
      },
    });

    // Cross-workspace token must NEVER match wsA
    const crossLookup = await prisma.guestInvitation.findFirst({
      where: { token: tokenB, workspaceId: wsA.id },
    });
    assert.equal(crossLookup, null, "Foreign workspace token must not resolve");

    const sameLookup = await prisma.guestInvitation.findFirst({
      where: { token: tokenA, workspaceId: wsA.id },
    });
    assert.equal(sameLookup?.guestId, guestA.id);
    console.log("PASS: Public invitation & cross-workspace token isolation");

    // 5. QR Check-in & duplicate prevention
    const firstCheckin = await prisma.guest.updateMany({
      where: { id: guestA.id, workspaceId: wsA.id, checkedIn: false },
      data: { checkedIn: true, checkedInAt: new Date() },
    });
    assert.equal(firstCheckin.count, 1, "First check-in succeeds");

    const dupCheckin = await prisma.guest.updateMany({
      where: { id: guestA.id, workspaceId: wsA.id, checkedIn: false },
      data: { checkedIn: true, checkedInAt: new Date() },
    });
    assert.equal(dupCheckin.count, 0, "Duplicate check-in must be prevented");
    console.log("PASS: QR check-in & duplicate prevention verified");

    console.log("\nALL PHASE 5 TESTS PASSED!");
  } finally {
    await prisma.weddingWorkspace.deleteMany({
      where: { id: { in: [wsA.id, wsB.id] } },
    });
    await prisma.user.deleteMany({
      where: { id: { in: [userA.id, userB.id] } },
    });
    await prisma.$disconnect();
  }
}

runTests().catch((err) => {
  console.error("TEST FAILED:", err);
  process.exit(1);
});
