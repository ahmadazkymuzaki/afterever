import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { ensureDefaultPlansAndSettings } from "@/lib/saas-defaults";

export async function GET() {
  try {
    await ensureDefaultPlansAndSettings();
    const plans = await prisma.subscriptionPlan.findMany({
      where: { isActive: true },
      include: {
        entitlements: {
          orderBy: { featureKey: "asc" },
        },
      },
      orderBy: { sortOrder: "asc" },
    });

    return NextResponse.json({ plans });
  } catch (err) {
    console.error("[Plans] Error:", err);
    return NextResponse.json(
      { error: "Gagal memuat daftar paket langganan." },
      { status: 500 }
    );
  }
}
