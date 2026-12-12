import "dotenv/config";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import { subDays, addDays } from "date-fns";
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
} from "../src/lib/auth";
import { createWorkspaceWithDefaults } from "../src/lib/workspace-defaults";
import { FEATURE_KEYS } from "../src/lib/saas-defaults";
import {
  EntitlementError,
  getWorkspaceEntitlements,
  requireFeature,
  requireGuestCapacity,
  requireInvitationTemplateAllowed,
  requireStorageCapacity,
} from "../src/lib/entitlements";
import { reconcileWorkspaceSubscription } from "../src/lib/subscriptions";
import {
  PaymentError,
  createCheckoutPayment,
  processTripayCallback,
  syncTripayPaymentStatus,
} from "../src/lib/payments/service";
import {
  clearTripayChannelCache,
  createTripayClosedPaymentSignature,
  fetchTripayPaymentChannels,
  getTripayConfig,
  setTripayFetchImpl,
} from "../src/lib/payments/tripay";
import { generateTotpCode, generateTotpSecret, verifyTotpCode } from "../src/lib/totp";
import { logPlatformAudit } from "../src/lib/admin-auth";

const SANDBOX_API_KEY = "DEV-test-tripay-api-key";
const SANDBOX_PRIVATE_KEY = "DEV-test-tripay-private-key";
const SANDBOX_MERCHANT_CODE = "T0001TEST";

function buildSandboxHeaders(rawBody: string, privateKey = SANDBOX_PRIVATE_KEY, event = "payment_status") {
  const sig = crypto
    .createHmac("sha256", privateKey)
    .update(rawBody)
    .digest("hex");
  return new Headers({
    "x-callback-event": event,
    "x-callback-signature": sig,
  });
}

async function runTests() {
  await ensureSqlitePragmas();

  // Save original env & configure TriPay Sandbox env for isolated test run
  const prevEnv = {
    TRIPAY_MODE: process.env.TRIPAY_MODE,
    TRIPAY_API_KEY: process.env.TRIPAY_API_KEY,
    TRIPAY_PRIVATE_KEY: process.env.TRIPAY_PRIVATE_KEY,
    TRIPAY_MERCHANT_CODE: process.env.TRIPAY_MERCHANT_CODE,
  };
  process.env.TRIPAY_MODE = "sandbox";
  process.env.TRIPAY_API_KEY = SANDBOX_API_KEY;
  process.env.TRIPAY_PRIVATE_KEY = SANDBOX_PRIVATE_KEY;
  process.env.TRIPAY_MERCHANT_CODE = SANDBOX_MERCHANT_CODE;

  // Deterministic TriPay Sandbox mock transport tracking remote state per reference
  const mockRemoteTx = new Map<
    string,
    { reference: string; merchant_ref: string; amount: number; status: string; method: string }
  >();

  const defaultSandboxFetch: typeof fetch = async (input, init) => {
    const url = String(input);
    const cfg = getTripayConfig();
    assert.ok(
      url.startsWith("https://tripay.co.id/api-sandbox"),
      `Expected TriPay sandbox baseUrl, got ${url}`
    );
    const authHeader = new Headers(init?.headers).get("authorization");
    assert.equal(authHeader, `Bearer ${cfg.apiKey}`, "Bearer API key header must match");

    if (url.endsWith("/merchant/payment-channel")) {
      return new Response(
        JSON.stringify({
          success: true,
          data: [
            {
              code: "QRIS",
              name: "QRIS by ShopeePay",
              group: "E-Wallet",
              type: "direct",
              fee_merchant: { flat: 750, percent: 0.7 },
              fee_customer: { flat: 0, percent: 0 },
              total_fee: { flat: 750, percent: 0.7 },
              minimum_amount: 1000,
              maximum_amount: 10000000,
              icon_url: "https://tripay.co.id/images/payment-channel/qris.png",
              active: true,
            },
            {
              code: "BRIVA",
              name: "BRI Virtual Account",
              group: "Virtual Account",
              type: "direct",
              fee_merchant: { flat: 4250, percent: 0 },
              fee_customer: { flat: 0, percent: 0 },
              total_fee: { flat: 4250, percent: 0 },
              minimum_amount: 10000,
              maximum_amount: 50000000,
              icon_url: "https://tripay.co.id/images/payment-channel/briva.png",
              active: true,
            },
            {
              code: "DANA",
              name: "DANA",
              group: "E-Wallet",
              type: "redirect",
              fee_merchant: { flat: 0, percent: 1.5 },
              fee_customer: { flat: 0, percent: 0 },
              total_fee: { flat: 0, percent: 1.5 },
              minimum_amount: 1000,
              maximum_amount: 10000000,
              icon_url: null,
              active: true,
            },
            {
              code: "INACTIVECH",
              name: "Inactive Channel",
              group: "Virtual Account",
              type: "direct",
              fee_merchant: { flat: 0, percent: 0 },
              fee_customer: { flat: 0, percent: 0 },
              total_fee: { flat: 0, percent: 0 },
              minimum_amount: 1000,
              maximum_amount: 1000000,
              icon_url: null,
              active: false,
            },
          ],
        }),
        { status: 200 }
      );
    }

    if (url.endsWith("/transaction/create")) {
      const reqBody = JSON.parse(String(init?.body ?? "{}")) as Record<string, unknown>;
      const merchantRef = String(reqBody.merchant_ref);
      const amount = Number(reqBody.amount);
      const method = String(reqBody.method);
      const expectedSig = createTripayClosedPaymentSignature(
        SANDBOX_MERCHANT_CODE,
        merchantRef,
        amount,
        SANDBOX_PRIVATE_KEY
      );
      assert.equal(reqBody.signature, expectedSig, "Closed Payment signature must match TriPay spec");

      const reference = `DEV-T${crypto.randomBytes(5).toString("hex").toUpperCase()}`;
      mockRemoteTx.set(reference, {
        reference,
        merchant_ref: merchantRef,
        amount,
        status: "UNPAID",
        method,
      });

      return new Response(
        JSON.stringify({
          success: true,
          data: {
            reference,
            merchant_ref: merchantRef,
            payment_method: method,
            payment_name: method === "QRIS" ? "QRIS by ShopeePay" : "BRI Virtual Account",
            amount,
            fee_merchant: 1000,
            fee_customer: 0,
            total_fee: 1000,
            amount_received: amount - 1000,
            pay_code: method === "BRIVA" ? "88880100012345" : null,
            pay_url: `https://tripay.co.id/checkout/${reference}`,
            checkout_url: `https://tripay.co.id/checkout/${reference}`,
            qr_string: method === "QRIS" ? `000201QRIS${reference}` : null,
            qr_url: method === "QRIS" ? `https://tripay.co.id/qr/${reference}` : null,
            status: "UNPAID",
            expired_time: Math.floor(Date.now() / 1000) + 86400,
            instructions: [
              {
                title: "Mobile Banking",
                steps: ["Buka aplikasi bank Anda", "Masukkan kode bayar dan konfirmasi"],
              },
            ],
          },
        }),
        { status: 200 }
      );
    }

    if (url.includes("/transaction/detail?reference=")) {
      const ref = decodeURIComponent(url.split("reference=")[1] ?? "");
      const remote = mockRemoteTx.get(ref);
      if (!remote) {
        return new Response(JSON.stringify({ success: false, message: "Not found" }), {
          status: 404,
        });
      }
      return new Response(
        JSON.stringify({
          success: true,
          data: {
            reference: remote.reference,
            merchant_ref: remote.merchant_ref,
            payment_method: remote.method,
            payment_name: remote.method,
            amount: remote.amount,
            fee_merchant: 1000,
            fee_customer: 0,
            total_fee: 1000,
            amount_received: remote.amount - 1000,
            pay_code: null,
            checkout_url: `https://tripay.co.id/checkout/${remote.reference}`,
            status: remote.status,
            expired_time: Math.floor(Date.now() / 1000) + 86400,
            paid_at: remote.status === "PAID" ? Math.floor(Date.now() / 1000) : null,
            instructions: [],
          },
        }),
        { status: 200 }
      );
    }

    return new Response(JSON.stringify({ success: false }), { status: 404 });
  };
  setTripayFetchImpl(defaultSandboxFetch);

  const suffix = crypto.randomBytes(4).toString("hex");
  const hash = await hashPassword("SaasTest123!");

  const userA = await prisma.user.create({
    data: {
      email: `saas-a-${suffix}@test.everafter.id`,
      name: "Customer A",
      passwordHash: hash,
    },
  });
  const userB = await prisma.user.create({
    data: {
      email: `saas-b-${suffix}@test.everafter.id`,
      name: "Customer B",
      passwordHash: hash,
    },
  });

  const { workspace: wsA } = await createWorkspaceWithDefaults(userA.id, {
    partner1Name: "Raka",
    partner2Name: "Dina",
    registrationType: "KUA",
    estimatedGuests: 150,
    totalBudget: 100_000_000,
    currentSavings: 20_000_000,
    monthlySavingsTarget: 5_000_000,
  });

  const { workspace: wsB } = await createWorkspaceWithDefaults(userB.id, {
    partner1Name: "Yoga",
    partner2Name: "Maya",
    registrationType: "DUKCAPIL",
    estimatedGuests: 100,
    totalBudget: 80_000_000,
    currentSavings: 10_000_000,
    monthlySavingsTarget: 4_000_000,
  });

  try {
    // 1. Verification token & default FREE plan
    const { rawToken: verifyToken } = await createAuthToken(userA.id, "EMAIL_VERIFY", 60);
    const verified = await consumeAuthToken(verifyToken, "EMAIL_VERIFY");
    assert.equal(verified?.userId, userA.id);
    const entFree = await getWorkspaceEntitlements(wsA.id);
    assert.equal(entFree.effectiveTier, "FREE");
    assert.equal(entFree.limits.maxGuests, 50);
    assert.equal(entFree.features.mahar, false);

    // Preserve digital invitation wedding gift separate from TriPay SaaS billing
    await prisma.invitation.update({
      where: { workspaceId: wsA.id },
      data: { bankName: "BCA", bankAccountNo: "1234567890", bankAccountName: "Raka & Dina" },
    });
    console.log("PASS: Registration token & default FREE plan initialized");

    // 2. Centralized Feature Gating on FREE Workspace
    await assert.rejects(
      () => requireFeature(wsA.id, FEATURE_KEYS.FEATURE_MAHAR),
      (e: unknown) => e instanceof EntitlementError && e.status === 403
    );
    await assert.rejects(
      () => requireFeature(wsA.id, FEATURE_KEYS.FEATURE_QR_CHECKIN),
      (e: unknown) => e instanceof EntitlementError && e.status === 403
    );
    await assert.rejects(
      () => requireGuestCapacity(wsA.id, 51),
      (e: unknown) => e instanceof EntitlementError && e.status === 403
    );
    await assert.rejects(
      () => requireStorageCapacity(wsA.id, 51 * 1024 * 1024),
      (e: unknown) => e instanceof EntitlementError && e.status === 403
    );
    const premiumTpl = await prisma.invitationTemplate.findFirstOrThrow({
      where: { isPremium: true },
    });
    await assert.rejects(
      () => requireInvitationTemplateAllowed(wsA.id, premiumTpl.id),
      (e: unknown) => e instanceof EntitlementError && e.status === 403
    );
    console.log("PASS: Server-side feature gating enforces limits on FREE plan");

    // 3. Dynamic Channel Retrieval from TriPay Sandbox API (inactive excluded)
    clearTripayChannelCache();
    const chResp = await fetchTripayPaymentChannels({ forceRefresh: true });
    assert.equal(chResp.configured, true);
    assert.equal(chResp.mode, "sandbox");
    assert.equal(chResp.channels.some((c) => c.code === "QRIS"), true);
    assert.equal(chResp.channels.some((c) => c.code === "BRIVA"), true);
    assert.equal(chResp.channels.some((c) => c.code === "DANA"), true);
    assert.equal(
      chResp.channels.some((c) => c.code === "INACTIVECH"),
      false,
      "Inactive TriPay channels must be excluded"
    );
    await assert.rejects(
      () =>
        createCheckoutPayment({
          workspaceId: wsA.id,
          userId: userA.id,
          customerName: userA.name,
          customerEmail: userA.email,
          planCode: "PREMIUM_MONTHLY",
          paymentChannelCode: "INACTIVECH",
          idempotencyKey: `inactive-${suffix}`,
        }),
      (e: unknown) => e instanceof PaymentError && e.status === 400
    );
    console.log("PASS: Dynamic active channel retrieval from TriPay Sandbox API verified");

    // 4. Closed Payment Creation + Idempotency + Coupon Discount
    const idemKey = `tp-idem-${suffix}`;
    const checkout1 = await createCheckoutPayment({
      workspaceId: wsA.id,
      userId: userA.id,
      customerName: userA.name,
      customerEmail: userA.email,
      planCode: "PREMIUM_MONTHLY",
      paymentChannelCode: "QRIS",
      couponCode: "NIKAHBAHAGIA",
      idempotencyKey: idemKey,
    });
    assert.equal(checkout1.reusedIdempotent, false);
    assert.equal(checkout1.payment.provider, "TRIPAY");
    assert.equal(checkout1.payment.paymentMethod, "QRIS");
    assert.equal(checkout1.payment.amountIdr, 99000);
    assert.equal(checkout1.payment.discountIdr, 19800);
    assert.equal(checkout1.payment.finalAmountIdr, 79200);
    assert.ok(checkout1.payment.providerTransactionId?.startsWith("DEV-T"));
    assert.ok(checkout1.payment.qrUrl);

    const checkout2 = await createCheckoutPayment({
      workspaceId: wsA.id,
      userId: userA.id,
      customerName: userA.name,
      customerEmail: userA.email,
      planCode: "PREMIUM_MONTHLY",
      paymentChannelCode: "QRIS",
      idempotencyKey: idemKey,
    });
    assert.equal(checkout2.reusedIdempotent, true);
    assert.equal(checkout2.payment.id, checkout1.payment.id);
    console.log("PASS: Closed Payment transaction, idempotency & server-side pricing verified");

    // 5. Callback Security Tests (Invalid Signature, Wrong Event, Wrong Merchant Ref, Wrong Amount, UNPAID)
    const p1 = checkout1.payment;
    const paidPayloadObj = {
      reference: p1.providerTransactionId,
      merchant_ref: p1.orderId,
      payment_method: "QRIS by ShopeePay",
      payment_method_code: "QRIS",
      total_amount: p1.finalAmountIdr,
      fee_merchant: 1000,
      fee_customer: 0,
      total_fee: 1000,
      amount_received: p1.finalAmountIdr - 1000,
      is_closed_payment: 1,
      status: "PAID",
      paid_at: Math.floor(Date.now() / 1000),
    };
    const paidRaw = JSON.stringify(paidPayloadObj);

    // 5a. Invalid callback signature
    const badSigRes = await processTripayCallback({
      rawBody: paidRaw,
      headers: new Headers({
        "x-callback-event": "payment_status",
        "x-callback-signature": "forged-hmac-signature",
      }),
      payload: paidPayloadObj,
    });
    assert.equal(badSigRes.success, false);
    assert.equal(badSigRes.status, 401);

    // 5b. Invalid callback event
    const badEventRes = await processTripayCallback({
      rawBody: paidRaw,
      headers: buildSandboxHeaders(paidRaw, SANDBOX_PRIVATE_KEY, "other_event"),
      payload: paidPayloadObj,
    });
    assert.equal(badEventRes.success, false);
    assert.equal(badEventRes.status, 403);

    // 5c. Incorrect merchant reference
    const wrongRefPayload = { ...paidPayloadObj, merchant_ref: `EA-NONEXISTENT-${suffix}` };
    const wrongRefRaw = JSON.stringify(wrongRefPayload);
    const wrongRefRes = await processTripayCallback({
      rawBody: wrongRefRaw,
      headers: buildSandboxHeaders(wrongRefRaw),
      payload: wrongRefPayload,
    });
    assert.equal(wrongRefRes.success, false);
    assert.equal(wrongRefRes.status, 404);

    // 5d. Incorrect amount
    const wrongAmtPayload = { ...paidPayloadObj, total_amount: 1000 };
    const wrongAmtRaw = JSON.stringify(wrongAmtPayload);
    const wrongAmtRes = await processTripayCallback({
      rawBody: wrongAmtRaw,
      headers: buildSandboxHeaders(wrongAmtRaw),
      payload: wrongAmtPayload,
    });
    assert.equal(wrongAmtRes.success, false);
    assert.equal(wrongAmtRes.status, 400);

    // 5e. UNPAID status does NOT activate
    const unpaidPayload = { ...paidPayloadObj, status: "UNPAID", paid_at: null };
    const unpaidRaw = JSON.stringify(unpaidPayload);
    const unpaidRes = await processTripayCallback({
      rawBody: unpaidRaw,
      headers: buildSandboxHeaders(unpaidRaw),
      payload: unpaidPayload,
    });
    assert.equal(unpaidRes.success, true);
    assert.equal((await getWorkspaceEntitlements(wsA.id)).effectiveTier, "FREE");
    console.log("PASS: Invalid signature/event/ref/amount rejected & UNPAID does not activate");

    // 6. Successful Payment Callback + Duplicate Callback Deduplication
    const okPaidRes = await processTripayCallback({
      rawBody: paidRaw,
      headers: buildSandboxHeaders(paidRaw),
      payload: paidPayloadObj,
    });
    assert.equal(okPaidRes.success, true);
    assert.equal(okPaidRes.paymentStatus, "PAID");

    const dupPaidRes = await processTripayCallback({
      rawBody: paidRaw,
      headers: buildSandboxHeaders(paidRaw),
      payload: paidPayloadObj,
    });
    assert.equal(dupPaidRes.success, true);
    assert.equal(dupPaidRes.duplicate, true, "Duplicate TriPay callback must be deduplicated");

    const entPremiumA = await getWorkspaceEntitlements(wsA.id);
    assert.equal(entPremiumA.effectiveTier, "PREMIUM");
    assert.equal(entPremiumA.features.mahar, true);
    assert.equal(entPremiumA.features.qrCheckin, true);
    console.log("PASS: Valid PAID callback unlocked entitlements & duplicate callback deduplicated");

    // 7. Failed & Expired Callbacks NEVER Activate Premium
    const failedCheckout = await createCheckoutPayment({
      workspaceId: wsB.id,
      userId: userB.id,
      customerName: userB.name,
      customerEmail: userB.email,
      planCode: "PREMIUM_MONTHLY",
      paymentChannelCode: "BRIVA",
      idempotencyKey: `tp-fail-${suffix}`,
    });
    assert.ok(failedCheckout.payment.vaNumber);
    const failPayload = {
      reference: failedCheckout.payment.providerTransactionId,
      merchant_ref: failedCheckout.payment.orderId,
      total_amount: failedCheckout.payment.finalAmountIdr,
      is_closed_payment: 1,
      status: "FAILED",
    };
    const failRaw = JSON.stringify(failPayload);
    const failRes = await processTripayCallback({
      rawBody: failRaw,
      headers: buildSandboxHeaders(failRaw),
      payload: failPayload,
    });
    assert.equal(failRes.paymentStatus, "FAILED");
    assert.equal((await getWorkspaceEntitlements(wsB.id)).effectiveTier, "FREE");

    const expiredCheckout = await createCheckoutPayment({
      workspaceId: wsB.id,
      userId: userB.id,
      customerName: userB.name,
      customerEmail: userB.email,
      planCode: "PREMIUM_YEARLY",
      paymentChannelCode: "DANA",
      idempotencyKey: `tp-exp-${suffix}`,
    });
    const expPayload = {
      reference: expiredCheckout.payment.providerTransactionId,
      merchant_ref: expiredCheckout.payment.orderId,
      total_amount: expiredCheckout.payment.finalAmountIdr,
      is_closed_payment: 1,
      status: "EXPIRED",
    };
    const expRaw = JSON.stringify(expPayload);
    const expRes = await processTripayCallback({
      rawBody: expRaw,
      headers: buildSandboxHeaders(expRaw),
      payload: expPayload,
    });
    assert.equal(expRes.paymentStatus, "EXPIRED");
    assert.equal((await getWorkspaceEntitlements(wsB.id)).effectiveTier, "FREE");
    console.log("PASS: FAILED & EXPIRED callbacks updated invoices to VOID without activating premium");

    // 8. Payment Status Synchronization via TriPay /transaction/detail
    const syncCheckout = await createCheckoutPayment({
      workspaceId: wsB.id,
      userId: userB.id,
      customerName: userB.name,
      customerEmail: userB.email,
      planCode: "LIFETIME",
      paymentChannelCode: "BRIVA",
      idempotencyKey: `tp-sync-${suffix}`,
    });
    const remoteEntry = mockRemoteTx.get(syncCheckout.payment.providerTransactionId!);
    assert.ok(remoteEntry);
    remoteEntry.status = "PAID";

    const syncRes = await syncTripayPaymentStatus({
      paymentId: syncCheckout.payment.id,
      workspaceId: wsB.id,
    });
    assert.equal(syncRes.synced, true);
    assert.equal(syncRes.payment.status, "PAID");
    assert.equal((await getWorkspaceEntitlements(wsB.id)).effectiveTier, "LIFETIME");
    console.log("PASS: Live status synchronization with TriPay detail endpoint verified");

    // 9. Grace Period, Expiration & 100% Data Preservation + Wedding Gift Isolation
    const dowryA = await prisma.dowry.findUniqueOrThrow({ where: { workspaceId: wsA.id } });
    const maharItem = await prisma.dowryItem.create({
      data: {
        workspaceId: wsA.id,
        dowryId: dowryA.id,
        name: "Logam Mulia 25 Gram",
        category: "GOLD",
        estimatedPrice: 35_000_000,
      },
    });
    const activeSubA = await prisma.subscription.findFirstOrThrow({
      where: { workspaceId: wsA.id, isCurrent: true },
    });
    await prisma.subscription.update({
      where: { id: activeSubA.id },
      data: {
        expiresAt: subDays(new Date(), 1),
        gracePeriodEndsAt: addDays(new Date(), 5),
      },
    });
    const pastDueSub = await reconcileWorkspaceSubscription(wsA.id);
    assert.equal(pastDueSub.status, "PAST_DUE");
    await prisma.subscription.update({
      where: { id: activeSubA.id },
      data: { gracePeriodEndsAt: subDays(new Date(), 1) },
    });
    const expiredEnt = await getWorkspaceEntitlements(wsA.id);
    assert.equal(expiredEnt.subscription.status, "EXPIRED");
    assert.equal(expiredEnt.effectiveTier, "FREE");
    assert.ok(await prisma.dowryItem.findUnique({ where: { id: maharItem.id } }));

    const invGiftCheck = await prisma.invitation.findUniqueOrThrow({
      where: { workspaceId: wsA.id },
    });
    assert.equal(invGiftCheck.bankAccountNo, "1234567890", "Wedding gift bank config must remain intact");

    // 10. Tenant Isolation, Super Admin TOTP MFA & Suspension
    await assert.rejects(
      () => assertWorkspaceAccess(userA.id, wsB.id),
      (e: unknown) => e instanceof AuthorizationError && e.status === 403
    );
    const secret = generateTotpSecret();
    assert.equal(verifyTotpCode(secret, generateTotpCode(secret)), true);
    assert.equal(verifyTotpCode(secret, "000000"), false);

    const rawUserSession = generateSecureToken(32);
    await prisma.accountSession.create({
      data: {
        userId: userA.id,
        tokenHash: hashToken(rawUserSession),
        expiresAt: addDays(new Date(), 1),
      },
    });
    assert.ok(await getUserFromSessionToken(rawUserSession));

    await prisma.$transaction([
      prisma.user.update({
        where: { id: userA.id },
        data: { status: "SUSPENDED", suspendedAt: new Date(), suspendedReason: "Test" },
      }),
      prisma.accountSession.deleteMany({ where: { userId: userA.id } }),
    ]);
    assert.equal(await getUserFromSessionToken(rawUserSession), null);

    await logPlatformAudit({
      actorEmail: "admin@everafter.id",
      action: "TEST_TRIPAY_SAAS",
      targetType: "USER",
      targetId: userA.id,
      summary: `TriPay SaaS test ${suffix}`,
    });
    console.log("PASS: Grace period, data preservation, gift isolation, RBAC & MFA verified");

    // 11. Empty reference, unknown status, fee_customer & sync reference checks
    const edgeCheckout = await createCheckoutPayment({
      workspaceId: wsA.id,
      userId: userA.id,
      customerName: userA.name,
      customerEmail: userA.email,
      planCode: "PREMIUM_MONTHLY",
      paymentChannelCode: "BRIVA",
      idempotencyKey: `tp-edge-${suffix}`,
    });
    const edgeP = edgeCheckout.payment;

    // 11a. Empty reference must be rejected (400)
    const emptyRefObj = {
      reference: "",
      merchant_ref: edgeP.orderId,
      total_amount: edgeP.finalAmountIdr,
      is_closed_payment: 1,
      status: "PAID",
    };
    const emptyRefRaw = JSON.stringify(emptyRefObj);
    const emptyRefRes = await processTripayCallback({
      rawBody: emptyRefRaw,
      headers: buildSandboxHeaders(emptyRefRaw),
      payload: emptyRefObj,
    });
    assert.equal(emptyRefRes.success, false);
    assert.equal(emptyRefRes.status, 400, "Empty reference must be rejected");

    // 11b. Mismatched reference in callback must be rejected (400)
    const misRefObj = {
      reference: "DEV-WRONG-REF",
      merchant_ref: edgeP.orderId,
      total_amount: edgeP.finalAmountIdr,
      is_closed_payment: 1,
      status: "PAID",
    };
    const misRefRaw = JSON.stringify(misRefObj);
    const misRefRes = await processTripayCallback({
      rawBody: misRefRaw,
      headers: buildSandboxHeaders(misRefRaw),
      payload: misRefObj,
    });
    assert.equal(misRefRes.success, false);
    assert.equal(misRefRes.status, 400, "Mismatched reference must be rejected");

    // 11c. Unknown callback status must be rejected (400), never mapped to PENDING
    const unkObj = {
      reference: edgeP.providerTransactionId,
      merchant_ref: edgeP.orderId,
      total_amount: edgeP.finalAmountIdr,
      is_closed_payment: 1,
      status: "MYSTERY_STATUS",
    };
    const unkRaw = JSON.stringify(unkObj);
    const unkRes = await processTripayCallback({
      rawBody: unkRaw,
      headers: buildSandboxHeaders(unkRaw),
      payload: unkObj,
    });
    assert.equal(unkRes.success, false);
    assert.equal(unkRes.status, 400, "Unknown status must be rejected");

    // 11d. Fee customer included in total_amount & amount must succeed
    const feeCustCheckout = await createCheckoutPayment({
      workspaceId: wsA.id,
      userId: userA.id,
      customerName: userA.name,
      customerEmail: userA.email,
      planCode: "PREMIUM_YEARLY",
      paymentChannelCode: "BRIVA",
      idempotencyKey: `tp-feecust-${suffix}`,
    });
    const feeP = feeCustCheckout.payment;
    const feeObj = {
      reference: feeP.providerTransactionId,
      merchant_ref: feeP.orderId,
      amount: feeP.finalAmountIdr,
      fee_customer: 4500,
      total_amount: feeP.finalAmountIdr + 4500,
      is_closed_payment: 1,
      status: "PAID",
      paid_at: Math.floor(Date.now() / 1000),
    };
    const feeRaw = JSON.stringify(feeObj);
    const feeRes = await processTripayCallback({
      rawBody: feeRaw,
      headers: buildSandboxHeaders(feeRaw),
      payload: feeObj,
    });
    assert.equal(feeRes.success, true);
    assert.equal(feeRes.paymentStatus, "PAID");

    // 11e. Sync detail with fee_customer included in amount must succeed
    const syncFeeCheckout = await createCheckoutPayment({
      workspaceId: wsA.id,
      userId: userA.id,
      customerName: userA.name,
      customerEmail: userA.email,
      planCode: "PREMIUM_YEARLY",
      paymentChannelCode: "BRIVA",
      idempotencyKey: `tp-sync-feecust-${suffix}`,
    });
    const syncFeeP = syncFeeCheckout.payment;
    setTripayFetchImpl(async (input) => {
      const url = String(input);
      if (url.includes("/transaction/detail?reference=")) {
        return new Response(
          JSON.stringify({
            success: true,
            data: {
              reference: syncFeeP.providerTransactionId,
              merchant_ref: syncFeeP.orderId,
              payment_method: "BRIVA",
              payment_name: "BRI Virtual Account",
              amount: syncFeeP.finalAmountIdr + 4500,
              fee_merchant: 0,
              fee_customer: 4500,
              total_fee: 4500,
              amount_received: syncFeeP.finalAmountIdr,
              status: "PAID",
              paid_at: Math.floor(Date.now() / 1000),
              instructions: [],
            },
          }),
          { status: 200 }
        );
      }
      return new Response(JSON.stringify({ success: false }), { status: 404 });
    });
    const syncFeeRes = await syncTripayPaymentStatus({
      paymentId: syncFeeP.id,
      workspaceId: wsA.id,
    });
    assert.equal(syncFeeRes.synced, true);
    assert.equal(syncFeeRes.payment.status, "PAID");
    setTripayFetchImpl(defaultSandboxFetch);
    console.log("PASS: Empty/mismatched reference, unknown status & fee_customer (callback + sync) validated");

    // 12. Concurrency: Callback + Sync simultaneously -> ONLY ONE subscription created
    const race1Checkout = await createCheckoutPayment({
      workspaceId: wsA.id,
      userId: userA.id,
      customerName: userA.name,
      customerEmail: userA.email,
      planCode: "PREMIUM_MONTHLY",
      paymentChannelCode: "QRIS",
      idempotencyKey: `tp-race1-${suffix}`,
    });
    const race1P = race1Checkout.payment;
    const race1Remote = mockRemoteTx.get(race1P.providerTransactionId!);
    assert.ok(race1Remote);
    race1Remote.status = "PAID";

    const race1Obj = {
      reference: race1P.providerTransactionId,
      merchant_ref: race1P.orderId,
      total_amount: race1P.finalAmountIdr,
      is_closed_payment: 1,
      status: "PAID",
      paid_at: Math.floor(Date.now() / 1000),
    };
    const race1Raw = JSON.stringify(race1Obj);

    const subsBeforeRace1 = await prisma.subscription.count({
      where: { workspaceId: wsA.id },
    });
    const [raceCbRes, raceSyncRes] = await Promise.all([
      processTripayCallback({
        rawBody: race1Raw,
        headers: buildSandboxHeaders(race1Raw),
        payload: race1Obj,
      }),
      syncTripayPaymentStatus({
        paymentId: race1P.id,
        workspaceId: wsA.id,
      }),
    ]);
    assert.equal(raceCbRes.success, true);
    assert.equal(raceSyncRes.payment.status, "PAID");
    const subsAfterRace1 = await prisma.subscription.count({
      where: { workspaceId: wsA.id },
    });
    assert.equal(
      subsAfterRace1 - subsBeforeRace1,
      1,
      "Concurrent callback + sync must create EXACTLY ONE subscription"
    );

    // 13. Concurrency: Two simultaneous PAID callbacks -> ONLY ONE subscription created
    const race2Checkout = await createCheckoutPayment({
      workspaceId: wsB.id,
      userId: userB.id,
      customerName: userB.name,
      customerEmail: userB.email,
      planCode: "PREMIUM_MONTHLY",
      paymentChannelCode: "BRIVA",
      idempotencyKey: `tp-race2-${suffix}`,
    });
    const race2P = race2Checkout.payment;
    const race2Obj = {
      reference: race2P.providerTransactionId,
      merchant_ref: race2P.orderId,
      total_amount: race2P.finalAmountIdr,
      is_closed_payment: 1,
      status: "PAID",
      paid_at: Math.floor(Date.now() / 1000),
    };
    const race2Raw = JSON.stringify(race2Obj);
    const subsBeforeRace2 = await prisma.subscription.count({
      where: { workspaceId: wsB.id },
    });
    const [dupCb1, dupCb2] = await Promise.all([
      processTripayCallback({
        rawBody: race2Raw,
        headers: buildSandboxHeaders(race2Raw),
        payload: race2Obj,
      }),
      processTripayCallback({
        rawBody: race2Raw,
        headers: buildSandboxHeaders(race2Raw),
        payload: race2Obj,
      }),
    ]);
    assert.equal(dupCb1.success, true);
    assert.equal(dupCb2.success, true);
    const subsAfterRace2 = await prisma.subscription.count({
      where: { workspaceId: wsB.id },
    });
    assert.equal(
      subsAfterRace2 - subsBeforeRace2,
      1,
      "Two simultaneous PAID callbacks must create EXACTLY ONE subscription"
    );
    console.log("PASS: Concurrent callback+sync and concurrent duplicate PAID callbacks atomic");

    // 14. CANCELLED, REFUNDED, and EXPIRED payments CANNOT be activated
    for (const blockedStatus of ["CANCELLED", "REFUNDED", "EXPIRED"] as const) {
      const blkCheckout = await createCheckoutPayment({
        workspaceId: wsB.id,
        userId: userB.id,
        customerName: userB.name,
        customerEmail: userB.email,
        planCode: "PREMIUM_MONTHLY",
        paymentChannelCode: "DANA",
        idempotencyKey: `tp-blk-${blockedStatus}-${suffix}`,
      });
      await prisma.payment.update({
        where: { id: blkCheckout.payment.id },
        data: { status: blockedStatus },
      });
      const blkRemote = mockRemoteTx.get(blkCheckout.payment.providerTransactionId!);
      if (blkRemote) blkRemote.status = "PAID";

      const blkObj = {
        reference: blkCheckout.payment.providerTransactionId,
        merchant_ref: blkCheckout.payment.orderId,
        total_amount: blkCheckout.payment.finalAmountIdr,
        is_closed_payment: 1,
        status: "PAID",
      };
      const blkRaw = JSON.stringify(blkObj);
      const cbAttempt = await processTripayCallback({
        rawBody: blkRaw,
        headers: buildSandboxHeaders(blkRaw),
        payload: blkObj,
      });
      assert.equal(cbAttempt.success, false, `${blockedStatus} callback must fail`);
      assert.equal(cbAttempt.status, 409);

      await assert.rejects(
        () =>
          syncTripayPaymentStatus({
            paymentId: blkCheckout.payment.id,
            workspaceId: wsB.id,
          }),
        (e: unknown) => e instanceof PaymentError && e.status === 409
      );
      const checkRow = await prisma.payment.findUniqueOrThrow({
        where: { id: blkCheckout.payment.id },
      });
      assert.equal(checkRow.status, blockedStatus, `${blockedStatus} must remain unchanged`);
    }
    console.log("PASS: CANCELLED, REFUNDED & EXPIRED payments blocked from activation");

    // 15. Sync detail reference mismatch, API timeout (504), and non-JSON HTML (502)
    setTripayFetchImpl(async () => {
      const err = new Error("The operation timed out");
      err.name = "TimeoutError";
      throw err;
    });
    await assert.rejects(
      () => syncTripayPaymentStatus({ paymentId: edgeP.id, workspaceId: wsA.id }),
      (e: unknown) =>
        e instanceof PaymentError &&
        e.status === 504 &&
        !e.message.includes(SANDBOX_API_KEY) &&
        !e.message.includes(SANDBOX_PRIVATE_KEY)
    );

    setTripayFetchImpl(async () => {
      return new Response("<html><body>502 Bad Gateway</body></html>", {
        status: 502,
        headers: { "Content-Type": "text/html" },
      });
    });
    await assert.rejects(
      () => syncTripayPaymentStatus({ paymentId: edgeP.id, workspaceId: wsA.id }),
      (e: unknown) => e instanceof PaymentError && e.status === 502
    );

    clearTripayChannelCache();
    const htmlChRes = await fetchTripayPaymentChannels({ forceRefresh: true });
    assert.equal(htmlChRes.channels.length, 0);
    assert.ok(htmlChRes.error);

    setTripayFetchImpl(async () => {
      return new Response(
        JSON.stringify({
          success: true,
          data: {
            reference: "DEV-OTHER-REF",
            merchant_ref: edgeP.orderId,
            payment_method: "BRIVA",
            payment_name: "BRI Virtual Account",
            amount: edgeP.finalAmountIdr,
            status: "PAID",
          },
        }),
        { status: 200 }
      );
    });
    await assert.rejects(
      () => syncTripayPaymentStatus({ paymentId: edgeP.id, workspaceId: wsA.id }),
      (e: unknown) => e instanceof PaymentError && e.status === 400
    );
    console.log("PASS: Timeout (504), HTML 502 non-JSON & sync reference mismatch handled safely");
  } finally {
    setTripayFetchImpl(null);
    process.env.TRIPAY_MODE = prevEnv.TRIPAY_MODE;
    process.env.TRIPAY_API_KEY = prevEnv.TRIPAY_API_KEY;
    process.env.TRIPAY_PRIVATE_KEY = prevEnv.TRIPAY_PRIVATE_KEY;
    process.env.TRIPAY_MERCHANT_CODE = prevEnv.TRIPAY_MERCHANT_CODE;

    await prisma.platformAuditLog.deleteMany({ where: { targetId: userA.id } });
    await prisma.weddingWorkspace.deleteMany({ where: { id: { in: [wsA.id, wsB.id] } } });
    await prisma.user.deleteMany({ where: { id: { in: [userA.id, userB.id] } } });
  }
}

runTests()
  .catch((err) => {
    console.error("PHASE 8 TRIPAY SAAS TEST FAILED:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
