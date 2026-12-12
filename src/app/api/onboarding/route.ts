import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { addDays } from "date-fns";
import { z } from "zod";
import {
  AuthError,
  getActiveWorkspaceForUser,
  requireUserApi,
} from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getPublicPlatformSettings } from "@/lib/settings/service";
import { isSafeClientUrl } from "@/lib/url-safety";
import { createWorkspaceWithDefaults } from "@/lib/workspace-defaults";

const safePhotoUrl = z
  .string()
  .trim()
  .max(500)
  .refine((v) => isSafeClientUrl(v, { allowRelative: true }), {
    message: "URL foto tidak valid.",
  })
  .optional()
  .default("");

const onboardingSchema = z.object({
  partner1Name: z.string().trim().min(2, "Nama Mempelai 1 wajib diisi.").max(100),
  partner2Name: z.string().trim().min(2, "Nama Mempelai 2 wajib diisi.").max(100),
  partner1Phone: z.string().trim().max(30).optional().default(""),
  partner2Phone: z.string().trim().max(30).optional().default(""),
  partner1PhotoUrl: safePhotoUrl,
  partner2PhotoUrl: safePhotoUrl,
  weddingDate: z.string().optional().default(""),
  akadDate: z.string().optional().default(""),
  receptionDate: z.string().optional().default(""),
  venueName: z.string().trim().max(150).optional().default(""),
  city: z.string().trim().max(100).optional().default(""),
  concept: z.string().trim().max(150).optional().default(""),
  theme: z.string().trim().max(150).optional().default(""),
  customs: z.string().trim().max(150).optional().default(""),
  registrationType: z.enum(["KUA", "DUKCAPIL", "OTHER"]).default("KUA"),
  estimatedGuests: z.coerce.number().int().min(10).max(10000).default(200),
  totalBudget: z.coerce.number().int().min(0).max(100_000_000_000).default(100_000_000),
  currentSavings: z.coerce.number().int().min(0).max(100_000_000_000).default(0),
  monthlySavingsTarget: z.coerce.number().int().min(0).max(10_000_000_000).default(5_000_000),
  partnerEmail: z.string().trim().email().toLowerCase().optional().or(z.literal("")),
  selectedPlanCode: z.string().trim().max(50).optional().default("FREE"),
  selectedTemplateCode: z.string().trim().max(80).optional().default(""),
});

export async function POST(req: NextRequest) {
  try {
    const user = await requireUserApi();
    const existing = await getActiveWorkspaceForUser(user.id);
    if (existing) {
      return NextResponse.json(
        {
          workspaceId: existing.workspace.id,
          redirectTo: "/app/dashboard",
        },
        { status: 200 }
      );
    }

    const body = await req.json();
    const parsed = onboardingSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Data onboarding tidak valid." },
        { status: 400 }
      );
    }

    const { workspace, profile } = await createWorkspaceWithDefaults(
      user.id,
      parsed.data
    );

    let partnerInviteUrl: string | undefined;
    if (
      parsed.data.partnerEmail &&
      parsed.data.partnerEmail !== user.email.toLowerCase()
    ) {
      const inviteToken = crypto.randomBytes(24).toString("hex");
      await prisma.workspaceInvitation.create({
        data: {
          workspaceId: workspace.id,
          email: parsed.data.partnerEmail,
          role: "PARTNER",
          token: inviteToken,
          status: "PENDING",
          invitedById: user.id,
          expiresAt: addDays(new Date(), 14),
        },
      });
      const publicSettings = await getPublicPlatformSettings();
      partnerInviteUrl = `${publicSettings.appUrl}/invite/${inviteToken}`;
    }

    const chosenCode = (parsed.data.selectedPlanCode || "FREE").toUpperCase();
    const chosenPlan = await prisma.subscriptionPlan.findUnique({
      where: { code: chosenCode },
    });
    const requiresPayment = Boolean(chosenPlan && chosenPlan.priceIdr > 0);
    const tplCode = parsed.data.selectedTemplateCode?.trim();
    const redirectTo = requiresPayment
      ? `/app/billing/plans?plan=${encodeURIComponent(chosenPlan!.code)}`
      : tplCode
        ? `/app/invitations?selectTemplate=${encodeURIComponent(tplCode)}`
        : "/app/dashboard";

    return NextResponse.json(
      {
        workspaceId: workspace.id,
        profileId: profile.id,
        partnerInviteUrl,
        redirectTo,
      },
      { status: 201 }
    );
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    console.error("[Onboarding] Error:", err);
    return NextResponse.json(
      { error: "Gagal membuat workspace pernikahan." },
      { status: 500 }
    );
  }
}
