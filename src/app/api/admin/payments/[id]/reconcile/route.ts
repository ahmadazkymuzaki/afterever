import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { AuthError, AuthorizationError } from "@/lib/auth";
import { logPlatformAudit, requireSuperAdminApi } from "@/lib/admin-auth";
import { markPaymentAsPaidAtomic, PaymentError } from "@/lib/payments/service";
import { prisma } from "@/lib/prisma";
import { getClientIp } from "@/lib/rate-limit";

const schema = z.object({
  action: z.enum(["MARK_PAID", "REFUND", "CANCEL"]),
  note: z.string().trim().max(300).optional(),
});

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { user: actor } = await requireSuperAdminApi();
    const { id } = await context.params;
    const body = await req.json();
    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Aksi rekonsiliasi tidak valid." }, { status: 400 });
    }

    const payment = await prisma.payment.findUnique({
      where: { id },
      include: { invoice: true },
    });
    if (!payment) {
      return NextResponse.json({ error: "Transaksi tidak ditemukan." }, { status: 404 });
    }

    if (parsed.data.action === "MARK_PAID") {
      const res = await markPaymentAsPaidAtomic({
        paymentId: payment.id,
        noteSummary: parsed.data.note
          ? `Rekonsiliasi manual Super Admin: ${parsed.data.note}`
          : undefined,
      });

      await logPlatformAudit({
        actorUserId: actor.id,
        actorEmail: actor.email,
        action: "RECONCILE_PAYMENT_PAID",
        targetType: "PAYMENT",
        targetId: payment.id,
        summary: `Menandai transaksi ${payment.orderId} (Rp ${payment.finalAmountIdr}) sebagai PAID secara manual`,
        metadata: { note: parsed.data.note },
        ipAddress: getClientIp(req.headers),
      });

      return NextResponse.json(res);
    }

    const nextPaymentStatus =
      parsed.data.action === "REFUND" ? "REFUNDED" : "CANCELLED";
    const nextInvoiceStatus =
      parsed.data.action === "REFUND" ? "REFUNDED" : "VOID";

    const updated = await prisma.$transaction(async (tx) => {
      const p = await tx.payment.update({
        where: { id: payment.id },
        data: { status: nextPaymentStatus },
      });
      if (payment.invoice) {
        await tx.invoice.update({
          where: { id: payment.invoice.id },
          data: { status: nextInvoiceStatus },
        });
      }
      return p;
    });

    await logPlatformAudit({
      actorUserId: actor.id,
      actorEmail: actor.email,
      action: `RECONCILE_PAYMENT_${nextPaymentStatus}`,
      targetType: "PAYMENT",
      targetId: payment.id,
      summary: `Mengubah status transaksi ${payment.orderId} menjadi ${nextPaymentStatus}`,
      metadata: { note: parsed.data.note },
      ipAddress: getClientIp(req.headers),
    });

    return NextResponse.json({ payment: updated });
  } catch (err) {
    if (err instanceof PaymentError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    if (err instanceof AuthError || err instanceof AuthorizationError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: "Gagal merekonsiliasi transaksi." },
      { status: 500 }
    );
  }
}
