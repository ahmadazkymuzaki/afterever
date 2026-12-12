import crypto from "crypto";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { ensureDefaultPlansAndSettings } from "@/lib/saas-defaults";
import { activateSubscriptionForWorkspace } from "@/lib/subscriptions";
import { logActivity } from "@/lib/workspace-defaults";
import { dispatchPlatformNotification } from "@/lib/notifications/dispatcher";
import {
  TripayApiError,
  createTripayClosedPayment,
  fetchTripayPaymentChannels,
  getResolvedTripayConfig,
  getTripayTransactionDetail,
  sanitizeCallbackPayload,
  verifyTripayCallback,
} from "./tripay";

export class PaymentError extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.name = "PaymentError";
    this.status = status;
  }
}

export async function validateCouponForCheckout(params: {
  code: string;
  workspaceId: string;
  planCode: string;
  planPriceIdr: number;
}) {
  const normalizedCode = params.code.trim().toUpperCase();
  const coupon = await prisma.coupon.findUnique({
    where: { code: normalizedCode },
  });

  if (!coupon || !coupon.isActive) {
    throw new PaymentError("Kode kupon tidak ditemukan atau sudah tidak aktif.");
  }

  const now = new Date();
  if (coupon.startsAt && now < coupon.startsAt) {
    throw new PaymentError("Promo kupon belum dimulai.");
  }
  if (coupon.expiresAt && now > coupon.expiresAt) {
    throw new PaymentError("Kode kupon sudah kedaluwarsa.");
  }
  if (coupon.maxRedemptions !== null && coupon.redemptionCount >= coupon.maxRedemptions) {
    throw new PaymentError("Kuota penggunaan kupon telah habis.");
  }
  if (coupon.applicablePlanCode && coupon.applicablePlanCode !== params.planCode) {
    throw new PaymentError(
      `Kupon ini hanya berlaku untuk paket ${coupon.applicablePlanCode}.`
    );
  }
  if (params.planPriceIdr < coupon.minPurchaseIdr) {
    throw new PaymentError(
      `Minimum transaksi untuk kupon ini adalah Rp ${coupon.minPurchaseIdr.toLocaleString("id-ID")}.`
    );
  }

  const priorRedemption = await prisma.couponRedemption.findUnique({
    where: {
      couponId_workspaceId: {
        couponId: coupon.id,
        workspaceId: params.workspaceId,
      },
    },
  });
  if (priorRedemption) {
    throw new PaymentError("Workspace Anda sudah pernah menggunakan kupon ini.");
  }

  let discountIdr =
    coupon.discountType === "PERCENT"
      ? Math.round((params.planPriceIdr * coupon.discountValue) / 100)
      : coupon.discountValue;

  if (coupon.maxDiscountIdr !== null) {
    discountIdr = Math.min(discountIdr, coupon.maxDiscountIdr);
  }
  discountIdr = Math.max(0, Math.min(discountIdr, params.planPriceIdr));

  return {
    coupon,
    discountIdr,
    finalAmountIdr: Math.max(0, params.planPriceIdr - discountIdr),
  };
}

function generateMerchantRef() {
  const ts = Date.now().toString(36).toUpperCase();
  const rand = crypto.randomBytes(3).toString("hex").toUpperCase();
  return `EA-${ts}-${rand}`;
}

function generateInvoiceNumber() {
  const now = new Date();
  const ymd = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, "0")}${String(
    now.getDate()
  ).padStart(2, "0")}`;
  const rand = crypto.randomBytes(3).toString("hex").toUpperCase();
  return `INV-${ymd}-${rand}`;
}

export async function createCheckoutPayment(params: {
  workspaceId: string;
  userId: string;
  customerName: string;
  customerEmail: string;
  customerPhone?: string | null;
  planCode: string;
  paymentChannelCode: string;
  couponCode?: string;
  idempotencyKey: string;
}) {
  await ensureDefaultPlansAndSettings();

  const existing = await prisma.payment.findUnique({
    where: { idempotencyKey: params.idempotencyKey },
    include: { plan: true, invoice: true, coupon: true },
  });
  if (existing) {
    if (existing.workspaceId !== params.workspaceId) {
      throw new PaymentError("Idempotency key konflik dengan transaksi lain.", 409);
    }
    return {
      payment: existing,
      invoice: existing.invoice,
      plan: existing.plan,
      instructions: existing.instructionsJson
        ? JSON.parse(existing.instructionsJson)
        : [],
      reusedIdempotent: true,
      immediateActivation: existing.status === "PAID",
    };
  }

  const plan = await prisma.subscriptionPlan.findUnique({
    where: { code: params.planCode },
  });
  if (!plan || !plan.isActive) {
    throw new PaymentError("Paket langganan tidak ditemukan atau tidak aktif.", 404);
  }
  if (plan.priceIdr <= 0 || plan.tier === "FREE") {
    throw new PaymentError(
      "Paket Gratis tidak memerlukan checkout pembayaran. Gunakan opsi ubah paket ke Gratis."
    );
  }

  let couponId: string | null = null;
  let discountIdr = 0;
  let finalAmountIdr = plan.priceIdr;

  if (params.couponCode && params.couponCode.trim()) {
    const applied = await validateCouponForCheckout({
      code: params.couponCode,
      workspaceId: params.workspaceId,
      planCode: plan.code,
      planPriceIdr: plan.priceIdr,
    });
    couponId = applied.coupon.id;
    discountIdr = applied.discountIdr;
    finalAmountIdr = applied.finalAmountIdr;
  }

  const merchantRef = generateMerchantRef();

  // 100% discount coupon -> server activates subscription immediately
  if (finalAmountIdr === 0) {
    const result = await prisma.$transaction(async (tx) => {
      const sub = await activateSubscriptionForWorkspace(tx, {
        workspaceId: params.workspaceId,
        planId: plan.id,
        status: "ACTIVE",
      });

      const payment = await tx.payment.create({
        data: {
          workspaceId: params.workspaceId,
          userId: params.userId,
          subscriptionId: sub.id,
          planId: plan.id,
          couponId,
          orderId: merchantRef,
          idempotencyKey: params.idempotencyKey,
          provider: "TRIPAY",
          paymentMethod: "COUPON_FREE",
          paymentChannelName: "Kupon Diskon 100%",
          paymentGroup: "Promo",
          amountIdr: plan.priceIdr,
          discountIdr,
          finalAmountIdr: 0,
          status: "PAID",
          paidAt: new Date(),
        },
        include: { plan: true },
      });

      const invoice = await tx.invoice.create({
        data: {
          invoiceNumber: generateInvoiceNumber(),
          workspaceId: params.workspaceId,
          subscriptionId: sub.id,
          paymentId: payment.id,
          subtotalIdr: plan.priceIdr,
          discountIdr,
          totalIdr: 0,
          status: "PAID",
          paidAt: new Date(),
          notes: `Aktivasi paket ${plan.name} dengan kupon diskon 100%`,
        },
      });

      if (couponId) {
        const freshCoupon = await tx.coupon.findUnique({
          where: { id: couponId },
          select: { id: true, maxRedemptions: true },
        });
        if (!freshCoupon) {
          throw new PaymentError("Kode kupon tidak ditemukan.", 404);
        }
        if (freshCoupon.maxRedemptions !== null) {
          const claimedCoupon = await tx.coupon.updateMany({
            where: {
              id: couponId,
              redemptionCount: { lt: freshCoupon.maxRedemptions },
            },
            data: { redemptionCount: { increment: 1 } },
          });
          if (claimedCoupon.count !== 1) {
            throw new PaymentError("Kuota penggunaan kupon telah habis.", 409);
          }
        } else {
          await tx.coupon.update({
            where: { id: couponId },
            data: { redemptionCount: { increment: 1 } },
          });
        }

        await tx.couponRedemption.create({
          data: {
            couponId,
            workspaceId: params.workspaceId,
            userId: params.userId,
            paymentId: payment.id,
            discountIdr,
          },
        });
      }

      return { payment, invoice, plan };
    });

    await logActivity(
      params.workspaceId,
      params.userId,
      "PAYMENT",
      "SUBSCRIPTION",
      result.payment.id,
      `Mengaktifkan paket ${plan.name} dengan kupon 100% (${merchantRef})`
    );

    return {
      ...result,
      instructions: [],
      reusedIdempotent: false,
      immediateActivation: true,
    };
  }

  // Validate active channel from live TriPay API
  const channelResp = await fetchTripayPaymentChannels();
  if (!channelResp.configured) {
    throw new PaymentError(
      channelResp.error || "TriPay belum dikonfigurasi pada server.",
      503
    );
  }

  const normalizedChannelCode = params.paymentChannelCode.trim().toUpperCase();
  const channel = channelResp.channels.find(
    (c) => c.code.toUpperCase() === normalizedChannelCode
  );
  if (!channel) {
    throw new PaymentError(
      `Channel pembayaran "${normalizedChannelCode}" tidak tersedia atau tidak aktif pada akun merchant TriPay.`,
      400
    );
  }
  if (channel.minimumAmount > 0 && finalAmountIdr < channel.minimumAmount) {
    throw new PaymentError(
      `Nominal minimum untuk ${channel.name} adalah Rp ${channel.minimumAmount.toLocaleString("id-ID")}.`
    );
  }
  if (channel.maximumAmount > 0 && finalAmountIdr > channel.maximumAmount) {
    throw new PaymentError(
      `Nominal maksimum untuk ${channel.name} adalah Rp ${channel.maximumAmount.toLocaleString("id-ID")}.`
    );
  }

  let tripayTx;
  try {
    tripayTx = await createTripayClosedPayment({
      channelCode: channel.code,
      merchantRef,
      amountIdr: finalAmountIdr,
      planSku: plan.code,
      planName: `EverAfter — ${plan.name}`,
      customerName: params.customerName,
      customerEmail: params.customerEmail,
      customerPhone: params.customerPhone,
    });
  } catch (err) {
    if (err instanceof TripayApiError) {
      throw new PaymentError(err.message, err.status);
    }
    throw err;
  }

  const result = await prisma.$transaction(async (tx) => {
    const payment = await tx.payment.create({
      data: {
        workspaceId: params.workspaceId,
        userId: params.userId,
        planId: plan.id,
        couponId,
        orderId: merchantRef,
        idempotencyKey: params.idempotencyKey,
        provider: "TRIPAY",
        paymentMethod: channel.code,
        paymentChannelName: tripayTx.paymentName || channel.name,
        paymentGroup: channel.group,
        providerTransactionId: tripayTx.reference,
        providerPaymentUrl: tripayTx.checkoutUrl || tripayTx.payUrl,
        vaNumber: tripayTx.payCode,
        qrisPayload: tripayTx.qrString,
        qrUrl: tripayTx.qrUrl,
        amountIdr: plan.priceIdr,
        discountIdr,
        feeMerchantIdr: tripayTx.feeMerchant,
        feeCustomerIdr: tripayTx.feeCustomer,
        totalFeeIdr: tripayTx.totalFee,
        finalAmountIdr,
        status: "PENDING",
        expiresAt: tripayTx.expiredAt,
        instructionsJson: JSON.stringify(tripayTx.instructions),
        metadataJson: JSON.stringify({
          payUrl: tripayTx.payUrl,
          checkoutUrl: tripayTx.checkoutUrl,
          amountReceived: tripayTx.amountReceived,
        }),
      },
      include: { plan: true },
    });

    const invoice = await tx.invoice.create({
      data: {
        invoiceNumber: generateInvoiceNumber(),
        workspaceId: params.workspaceId,
        paymentId: payment.id,
        subtotalIdr: plan.priceIdr,
        discountIdr,
        totalIdr: finalAmountIdr,
        status: "UNPAID",
        dueAt: tripayTx.expiredAt,
        notes: `Pembelian paket ${plan.name} via TriPay (${channel.name})`,
      },
    });

    return { payment, invoice, plan };
  });

  return {
    ...result,
    instructions: tripayTx.instructions,
    reusedIdempotent: false,
    immediateActivation: false,
  };
}

async function runWithSqliteRetry<T>(fn: () => Promise<T>, maxAttempts = 4): Promise<T> {
  let attempt = 0;
  while (true) {
    attempt += 1;
    try {
      return await fn();
    } catch (err) {
      const code =
        err instanceof Prisma.PrismaClientKnownRequestError ? err.code : "";
      const msg = err instanceof Error ? err.message : "";
      const isTransientLock =
        code === "P2034" ||
        code === "P2028" ||
        msg.includes("SQLITE_BUSY") ||
        msg.includes("database is locked");
      if (!isTransientLock || attempt >= maxAttempts) {
        throw err;
      }
      await new Promise((r) => setTimeout(r, 15 * attempt + Math.floor(Math.random() * 20)));
    }
  }
}

export async function markPaymentAsPaidAtomic(params: {
  paymentId: string;
  providerTransactionId?: string | null;
  paidAt?: Date | null;
  feeMerchantIdr?: number;
  feeCustomerIdr?: number;
  totalFeeIdr?: number;
  noteSummary?: string;
  allowExpiredAfterTripayVerification?: boolean;
}) {
  let policyAllowsLateExpired = false;
  if (params.allowExpiredAfterTripayVerification) {
    const policy = await prisma.platformSetting.findUnique({
      where: { key: "allow_expired_late_settlement" },
    });
    policyAllowsLateExpired = policy?.value === "true";
  }

  const allowedSourceStatuses = policyAllowsLateExpired
    ? ["PENDING", "EXPIRED"]
    : ["PENDING"];

  return runWithSqliteRetry(() =>
    prisma.$transaction(async (tx) => {
      const now = params.paidAt ?? new Date();

      const claimed = await tx.payment.updateMany({
        where: {
          id: params.paymentId,
          status: { in: allowedSourceStatuses },
        },
        data: {
          status: "PAID",
          paidAt: now,
          ...(params.providerTransactionId
            ? { providerTransactionId: params.providerTransactionId }
            : {}),
          ...(params.feeMerchantIdr !== undefined
            ? { feeMerchantIdr: params.feeMerchantIdr }
            : {}),
          ...(params.feeCustomerIdr !== undefined
            ? { feeCustomerIdr: params.feeCustomerIdr }
            : {}),
          ...(params.totalFeeIdr !== undefined
            ? { totalFeeIdr: params.totalFeeIdr }
            : {}),
        },
      });

      if (claimed.count === 0) {
        const current = await tx.payment.findUnique({
          where: { id: params.paymentId },
        });
        if (!current) {
          throw new PaymentError("Transaksi pembayaran tidak ditemukan.", 404);
        }
        if (current.status === "PAID") {
          return { payment: current, alreadyPaid: true };
        }
        if (current.status === "CANCELLED" || current.status === "REFUNDED") {
          throw new PaymentError(
            "Pembayaran yang telah dibatalkan atau di-refund tidak dapat diaktifkan.",
            409
          );
        }
        if (current.status === "EXPIRED") {
          throw new PaymentError(
            "Pembayaran kedaluwarsa tidak dapat diaktifkan tanpa verifikasi langsung TriPay dan izin kebijakan.",
            409
          );
        }
        throw new PaymentError(
          `Status pembayaran (${current.status}) tidak valid untuk aktivasi.`,
          409
        );
      }

      const payment = await tx.payment.findUniqueOrThrow({
        where: { id: params.paymentId },
        include: { plan: true, invoice: true },
      });

      const subscription = await activateSubscriptionForWorkspace(tx, {
        workspaceId: payment.workspaceId,
        planId: payment.planId,
        status: "ACTIVE",
        startAt: new Date(),
      });

      const updatedPayment = await tx.payment.update({
        where: { id: payment.id },
        data: {
          subscriptionId: subscription.id,
        },
      });

      if (payment.invoice) {
        await tx.invoice.update({
          where: { id: payment.invoice.id },
          data: {
            status: "PAID",
            paidAt: now,
            subscriptionId: subscription.id,
          },
        });
      }

      if (payment.couponId) {
        const existingRedemption = await tx.couponRedemption.findUnique({
          where: {
            couponId_workspaceId: {
              couponId: payment.couponId,
              workspaceId: payment.workspaceId,
            },
          },
        });
        if (!existingRedemption) {
          await tx.couponRedemption.create({
            data: {
              couponId: payment.couponId,
              workspaceId: payment.workspaceId,
              userId: payment.userId,
              paymentId: payment.id,
              discountIdr: payment.discountIdr,
            },
          });
          await tx.coupon.update({
            where: { id: payment.couponId },
            data: { redemptionCount: { increment: 1 } },
          });
        }
      }

      await tx.notification.create({
        data: {
          workspaceId: payment.workspaceId,
          type: "SYSTEM",
          title: `Pembayaran Paket ${payment.plan.name} Berhasil`,
          message:
            params.noteSummary ??
            `Pembayaran ${payment.orderId} sebesar Rp ${payment.finalAmountIdr.toLocaleString(
              "id-ID"
            )} telah terverifikasi oleh TriPay. Paket ${payment.plan.name} kini aktif.`,
          linkUrl: "/app/billing",
        },
      });

      await tx.activityLog.create({
        data: {
          workspaceId: payment.workspaceId,
          userId: payment.userId,
          action: "PAYMENT",
          entityType: "SUBSCRIPTION",
          entityId: subscription.id,
          summary: `Pembayaran TriPay ${payment.orderId} terverifikasi & paket ${payment.plan.name} aktif.`,
        },
      });

      return { payment: updatedPayment, subscription, alreadyPaid: false };
    })
  );
}

export function isValidTripayAmount(
  expectedBaseAmount: number,
  amounts: { totalAmount?: number; amount?: number; feeCustomer?: number }
): boolean {
  if (!Number.isFinite(expectedBaseAmount) || expectedBaseAmount < 0) {
    return false;
  }

  const feeCustomer = amounts.feeCustomer;
  if (
    feeCustomer !== undefined &&
    (!Number.isFinite(feeCustomer) || feeCustomer < 0)
  ) {
    return false;
  }

  if (amounts.amount !== undefined && Number.isFinite(amounts.amount)) {
    if (amounts.amount === expectedBaseAmount) return true;
    if (feeCustomer !== undefined && amounts.amount - feeCustomer === expectedBaseAmount) {
      return true;
    }
  }

  if (amounts.totalAmount !== undefined && Number.isFinite(amounts.totalAmount)) {
    if (amounts.totalAmount === expectedBaseAmount) return true;
    if (
      feeCustomer !== undefined &&
      amounts.totalAmount - feeCustomer === expectedBaseAmount
    ) {
      return true;
    }
  }

  return false;
}

export async function processTripayCallback(params: {
  rawBody: string;
  headers: Headers;
  payload: Record<string, unknown>;
}) {
  const tripayCfg = await getResolvedTripayConfig();
  const verification = verifyTripayCallback(
    params.headers,
    params.rawBody,
    params.payload,
    tripayCfg
  );

  const sanitizedRaw = sanitizeCallbackPayload(params.rawBody);

  const matchedPayment = verification.merchantRef
    ? await prisma.payment.findUnique({
        where: { orderId: verification.merchantRef },
        include: { invoice: true },
      })
    : null;

  if (!verification.valid) {
    await prisma.paymentWebhookEvent.create({
      data: {
        paymentId: matchedPayment?.id ?? null,
        provider: "TRIPAY",
        eventKey: `${verification.eventKey}:rejected:${crypto.randomBytes(4).toString("hex")}`,
        orderId: verification.merchantRef,
        signatureValid: verification.signatureValid,
        rawPayload: sanitizedRaw,
        processedStatus: verification.signatureValid ? "FAILED" : "REJECTED_SIGNATURE",
        errorMessage: verification.reason ?? "Callback TriPay tidak valid.",
        processedAt: new Date(),
      },
    });
    return {
      success: false,
      status: verification.httpStatus,
      message: verification.reason ?? "Callback TriPay tidak valid.",
    };
  }

  // Only treat previously PROCESSED / DUPLICATE callbacks as idempotent duplicates
  const existingEvent = await prisma.paymentWebhookEvent.findUnique({
    where: { eventKey: verification.eventKey },
  });
  if (
    existingEvent &&
    (existingEvent.processedStatus === "PROCESSED" ||
      existingEvent.processedStatus === "DUPLICATE")
  ) {
    return {
      success: true,
      status: 200,
      duplicate: true,
      orderId: verification.merchantRef,
      paymentStatus: matchedPayment?.status,
    };
  }

  if (!matchedPayment) {
    await prisma.paymentWebhookEvent.create({
      data: {
        paymentId: null,
        provider: "TRIPAY",
        eventKey: `${verification.eventKey}:failed:${crypto.randomBytes(4).toString("hex")}`,
        orderId: verification.merchantRef,
        signatureValid: true,
        rawPayload: sanitizedRaw,
        processedStatus: "FAILED",
        errorMessage: `Merchant ref "${verification.merchantRef ?? "-"}" tidak ditemukan.`,
        processedAt: new Date(),
      },
    });
    return {
      success: false,
      status: 404,
      message: "Merchant reference tidak ditemukan.",
    };
  }

  if (
    matchedPayment.providerTransactionId &&
    (!verification.reference ||
      matchedPayment.providerTransactionId !== verification.reference)
  ) {
    await prisma.paymentWebhookEvent.create({
      data: {
        paymentId: matchedPayment.id,
        provider: "TRIPAY",
        eventKey: `${verification.eventKey}:failed:${crypto.randomBytes(4).toString("hex")}`,
        orderId: verification.merchantRef,
        signatureValid: true,
        rawPayload: sanitizedRaw,
        processedStatus: "FAILED",
        errorMessage: `Referensi TriPay kosong atau tidak cocok (${verification.reference ?? "kosong"} != ${matchedPayment.providerTransactionId}).`,
        processedAt: new Date(),
      },
    });
    return {
      success: false,
      status: 400,
      message: "Referensi transaksi TriPay kosong atau tidak cocok.",
    };
  }

  if (
    !isValidTripayAmount(matchedPayment.finalAmountIdr, {
      totalAmount: verification.totalAmount,
      amount: verification.amount,
      feeCustomer: verification.feeCustomer,
    })
  ) {
    await prisma.paymentWebhookEvent.create({
      data: {
        paymentId: matchedPayment.id,
        provider: "TRIPAY",
        eventKey: `${verification.eventKey}:failed:${crypto.randomBytes(4).toString("hex")}`,
        orderId: verification.merchantRef,
        signatureValid: true,
        rawPayload: sanitizedRaw,
        processedStatus: "FAILED",
        errorMessage: `Nominal callback (${verification.totalAmount ?? verification.amount ?? "kosong"}) tidak cocok dengan tagihan server (${matchedPayment.finalAmountIdr}).`,
        processedAt: new Date(),
      },
    });
    return {
      success: false,
      status: 400,
      message: "Nominal pembayaran tidak sesuai tagihan server.",
    };
  }

  let eventRecord;
  try {
    eventRecord = existingEvent
      ? await prisma.paymentWebhookEvent.update({
          where: { id: existingEvent.id },
          data: {
            paymentId: matchedPayment.id,
            rawPayload: sanitizedRaw,
            processedStatus: "RECEIVED",
            errorMessage: null,
          },
        })
      : await prisma.paymentWebhookEvent.create({
          data: {
            paymentId: matchedPayment.id,
            provider: "TRIPAY",
            eventKey: verification.eventKey,
            orderId: verification.merchantRef,
            signatureValid: true,
            rawPayload: sanitizedRaw,
            processedStatus: "RECEIVED",
          },
        });
  } catch (err) {
    if (
      err instanceof Prisma.PrismaClientKnownRequestError &&
      err.code === "P2002"
    ) {
      return {
        success: true,
        status: 200,
        duplicate: true,
        orderId: matchedPayment.orderId,
        paymentStatus: matchedPayment.status,
      };
    }
    throw err;
  }

  if (verification.status === "PAID") {
    const paidAt = verification.paidAtUnix
      ? new Date(verification.paidAtUnix * 1000)
      : new Date();

    try {
      const res = await markPaymentAsPaidAtomic({
        paymentId: matchedPayment.id,
        providerTransactionId: verification.reference,
        paidAt,
        feeMerchantIdr: verification.feeMerchant,
        feeCustomerIdr: verification.feeCustomer,
        totalFeeIdr: verification.totalFee,
      });

      await prisma.paymentWebhookEvent.update({
        where: { id: eventRecord.id },
        data: {
          processedStatus: res.alreadyPaid ? "DUPLICATE" : "PROCESSED",
          processedAt: new Date(),
        },
      });

      if (!res.alreadyPaid) {
        const payCtx = await prisma.payment.findUnique({
          where: { id: matchedPayment.id },
          include: {
            plan: true,
            invoice: true,
            user: { select: { email: true, name: true, profile: { select: { phone: true } } } },
          },
        });
        if (payCtx) {
          const amountFormatted = `Rp ${payCtx.finalAmountIdr.toLocaleString("id-ID")}`;
          void dispatchPlatformNotification({
            event: "payment_success",
            email: payCtx.user?.email,
            phone: payCtx.user?.profile?.phone,
            recipientName: payCtx.user?.name,
            workspaceId: payCtx.workspaceId,
            userId: payCtx.userId,
            data: {
              orderId: payCtx.orderId,
              planName: payCtx.plan.name,
              amountFormatted,
            },
          });
          if (payCtx.invoice) {
            void dispatchPlatformNotification({
              event: "invoice",
              email: payCtx.user?.email,
              phone: payCtx.user?.profile?.phone,
              recipientName: payCtx.user?.name,
              workspaceId: payCtx.workspaceId,
              userId: payCtx.userId,
              data: {
                invoiceNumber: payCtx.invoice.invoiceNumber,
                planName: payCtx.plan.name,
                amountFormatted,
              },
            });
          }
        }
      }

      return {
        success: true,
        status: 200,
        duplicate: res.alreadyPaid,
        orderId: matchedPayment.orderId,
        paymentStatus: "PAID",
      };
    } catch (err) {
      if (err instanceof PaymentError && err.status === 409) {
        await prisma.paymentWebhookEvent.update({
          where: { id: eventRecord.id },
          data: {
            processedStatus: "FAILED",
            errorMessage: err.message,
            processedAt: new Date(),
          },
        });
        return {
          success: false,
          status: 409,
          message: err.message,
        };
      }
      throw err;
    }
  }

  if (
    verification.status === "EXPIRED" ||
    verification.status === "FAILED" ||
    verification.status === "REFUND"
  ) {
    const nextPayStatus =
      verification.status === "REFUND" ? "REFUNDED" : verification.status;
    const nextInvStatus = verification.status === "REFUND" ? "REFUNDED" : "VOID";

    if (matchedPayment.status === "PENDING" || nextPayStatus === "REFUNDED") {
      await prisma.$transaction(async (tx) => {
        await tx.payment.update({
          where: { id: matchedPayment.id },
          data: { status: nextPayStatus },
        });
        if (matchedPayment.invoice) {
          await tx.invoice.update({
            where: { id: matchedPayment.invoice.id },
            data: { status: nextInvStatus },
          });
        }
      });
    }

    await prisma.paymentWebhookEvent.update({
      where: { id: eventRecord.id },
      data: {
        processedStatus: "PROCESSED",
        processedAt: new Date(),
      },
    });

    if (nextPayStatus === "FAILED" || nextPayStatus === "EXPIRED") {
      const failCtx = await prisma.payment.findUnique({
        where: { id: matchedPayment.id },
        include: {
          user: { select: { email: true, name: true, profile: { select: { phone: true } } } },
        },
      });
      if (failCtx) {
        void dispatchPlatformNotification({
          event: "payment_failed",
          email: failCtx.user?.email,
          phone: failCtx.user?.profile?.phone,
          recipientName: failCtx.user?.name,
          workspaceId: failCtx.workspaceId,
          userId: failCtx.userId,
          data: {
            orderId: failCtx.orderId,
            status: nextPayStatus,
          },
        });
      }
    }

    return {
      success: true,
      status: 200,
      duplicate: false,
      orderId: matchedPayment.orderId,
      paymentStatus: nextPayStatus,
    };
  }

  await prisma.paymentWebhookEvent.update({
    where: { id: eventRecord.id },
    data: { processedStatus: "PROCESSED", processedAt: new Date() },
  });

  return {
    success: true,
    status: 200,
    duplicate: false,
    orderId: matchedPayment.orderId,
    paymentStatus: matchedPayment.status,
  };
}

/**
 * Queries official TriPay transaction detail endpoint and synchronizes local DB status.
 */
export async function syncTripayPaymentStatus(params: {
  paymentId: string;
  workspaceId: string;
}) {
  const payment = await prisma.payment.findFirst({
    where: {
      workspaceId: params.workspaceId,
      OR: [{ id: params.paymentId }, { orderId: params.paymentId }],
    },
    include: { plan: true, invoice: true },
  });

  if (!payment) {
    throw new PaymentError("Transaksi pembayaran tidak ditemukan.", 404);
  }

  if (!payment.providerTransactionId) {
    return { payment, synced: false };
  }

  if (payment.status === "CANCELLED" || payment.status === "REFUNDED") {
    throw new PaymentError(
      "Pembayaran yang telah dibatalkan atau di-refund tidak dapat diaktifkan.",
      409
    );
  }

  let detail;
  try {
    detail = await getTripayTransactionDetail(payment.providerTransactionId);
  } catch (err) {
    if (err instanceof TripayApiError) {
      throw new PaymentError(err.message, err.status);
    }
    throw err;
  }

  if (!detail.reference || detail.reference !== payment.providerTransactionId) {
    throw new PaymentError(
      "Referensi transaksi TriPay pada respons detail tidak cocok dengan transaksi.",
      400
    );
  }

  if (detail.merchantRef !== payment.orderId) {
    throw new PaymentError(
      "Referensi merchant pada respons TriPay tidak sesuai dengan transaksi.",
      400
    );
  }

  if (
    !isValidTripayAmount(payment.finalAmountIdr, {
      amount: detail.amount,
      totalAmount: detail.amount,
      feeCustomer: detail.feeCustomer,
    })
  ) {
    throw new PaymentError(
      "Nominal pada respons TriPay tidak sesuai dengan tagihan server.",
      400
    );
  }

  if (detail.status === "PAID" && payment.status !== "PAID") {
    await markPaymentAsPaidAtomic({
      paymentId: payment.id,
      providerTransactionId: detail.reference,
      paidAt: detail.paidAt ?? new Date(),
      feeMerchantIdr: detail.feeMerchant,
      feeCustomerIdr: detail.feeCustomer,
      totalFeeIdr: detail.totalFee,
      allowExpiredAfterTripayVerification: true,
    });
  } else if (
    (detail.status === "EXPIRED" || detail.status === "FAILED") &&
    payment.status === "PENDING"
  ) {
    await prisma.$transaction(async (tx) => {
      await tx.payment.update({
        where: { id: payment.id },
        data: { status: detail.status },
      });
      if (payment.invoice) {
        await tx.invoice.update({
          where: { id: payment.invoice.id },
          data: { status: "VOID" },
        });
      }
    });
  }

  const fresh = await prisma.payment.findUniqueOrThrow({
    where: { id: payment.id },
    include: { plan: true, invoice: true },
  });

  return {
    payment: fresh,
    instructions: detail.instructions,
    synced: true,
  };
}
