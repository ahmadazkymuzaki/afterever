import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireSuperAdminApi, logPlatformAudit } from "@/lib/admin-auth";
import { AuthError, AuthorizationError } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { INVITATION_TEMPLATES, TEMPLATE_BY_CODE } from "@/lib/invitations/templates-registry";
import {
  getTemplateDemoMap,
  resetTemplateDemoConfig,
  upsertTemplateDemoConfig,
} from "@/lib/invitations/template-demo-service";
import {
  DEMO_MEDIA_URL_PATTERN,
  GLOBAL_DEMO_TEMPLATE_CODE,
} from "@/lib/invitations/template-demo-types";

const nullableDemoUrl = z
  .string()
  .trim()
  .refine((v) => v === "" || DEMO_MEDIA_URL_PATTERN.test(v), {
    message: "URL media demo harus berasal dari unggahan Super Admin (/api/demo-media/...).",
  })
  .nullable()
  .optional();

const putDemoConfigSchema = z.object({
  templateCode: z.string().trim().min(1).max(80),
  coverImageUrl: nullableDemoUrl,
  thumbnailUrl: nullableDemoUrl,
  partner1PhotoUrl: nullableDemoUrl,
  partner2PhotoUrl: nullableDemoUrl,
  story1PhotoUrl: nullableDemoUrl,
  story2PhotoUrl: nullableDemoUrl,
  qrisImageUrl: nullableDemoUrl,
  gallery: z
    .array(
      z.object({
        id: z.string().trim().max(64).optional(),
        url: z
          .string()
          .trim()
          .regex(DEMO_MEDIA_URL_PATTERN, "URL foto galeri demo tidak valid."),
        caption: z.string().trim().max(160).nullable().optional(),
      })
    )
    .max(24)
    .optional(),
});

function isAllowedTemplateTarget(code: string): boolean {
  return code === GLOBAL_DEMO_TEMPLATE_CODE || TEMPLATE_BY_CODE.has(code);
}

export async function GET() {
  try {
    await requireSuperAdminApi();

    const [demoMap, assetAgg] = await Promise.all([
      getTemplateDemoMap(true),
      prisma.platformDemoAsset.aggregate({
        _count: { id: true },
        _sum: { sizeBytes: true },
      }),
    ]);

    return NextResponse.json({
      demoMap,
      stats: {
        totalTemplates: INVITATION_TEMPLATES.length,
        overriddenTemplates: Object.keys(demoMap.byTemplate).length,
        totalAssets: assetAgg._count.id,
        totalBytes: assetAgg._sum.sizeBytes ?? 0,
      },
    });
  } catch (err) {
    if (err instanceof AuthError || err instanceof AuthorizationError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    console.error("[Admin Template Demos GET] Error:", err);
    return NextResponse.json(
      { error: "Gagal memuat konfigurasi foto demo template." },
      { status: 500 }
    );
  }
}

export async function PUT(req: NextRequest) {
  try {
    const { user } = await requireSuperAdminApi();
    const raw = await req.json();
    const parsed = putDemoConfigSchema.safeParse(raw);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Data konfigurasi demo tidak valid." },
        { status: 400 }
      );
    }

    const { templateCode, ...slotInput } = parsed.data;
    if (!isAllowedTemplateTarget(templateCode)) {
      return NextResponse.json(
        { error: `Kode template "${templateCode}" tidak terdaftar.` },
        { status: 404 }
      );
    }

    const saved = await upsertTemplateDemoConfig({
      templateCode,
      input: slotInput,
      updatedById: user.id,
    });

    const label =
      templateCode === GLOBAL_DEMO_TEMPLATE_CODE
        ? "Default Global Semua Template"
        : TEMPLATE_BY_CODE.get(templateCode)?.name || templateCode;

    await logPlatformAudit({
      actorUserId: user.id,
      actorEmail: user.email,
      action: "UPDATE_TEMPLATE_DEMO_CONFIG",
      targetType: "TemplateDemoConfig",
      targetId: templateCode,
      summary: `Memperbarui pengaturan foto demo untuk "${label}"`,
      metadata: {
        templateCode,
        galleryCount: saved.gallery.length,
        hasCover: Boolean(saved.coverImageUrl),
        hasGroom: Boolean(saved.partner1PhotoUrl),
        hasBride: Boolean(saved.partner2PhotoUrl),
      },
      ipAddress: req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? null,
    });

    const demoMap = await getTemplateDemoMap(true);
    return NextResponse.json({ saved, demoMap });
  } catch (err) {
    if (err instanceof AuthError || err instanceof AuthorizationError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    if (err instanceof Error) {
      return NextResponse.json({ error: err.message }, { status: 400 });
    }
    return NextResponse.json(
      { error: "Gagal menyimpan konfigurasi foto demo." },
      { status: 500 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const { user } = await requireSuperAdminApi();
    const templateCode = req.nextUrl.searchParams.get("templateCode")?.trim() || "";

    if (!templateCode || !isAllowedTemplateTarget(templateCode)) {
      return NextResponse.json(
        { error: "Kode template tidak valid untuk direset." },
        { status: 400 }
      );
    }

    const reset = await resetTemplateDemoConfig(templateCode);

    if (reset) {
      await logPlatformAudit({
        actorUserId: user.id,
        actorEmail: user.email,
        action: "RESET_TEMPLATE_DEMO_CONFIG",
        targetType: "TemplateDemoConfig",
        targetId: templateCode,
        summary: `Mereset pengaturan foto demo untuk "${templateCode}"`,
        metadata: { templateCode },
        ipAddress: req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? null,
      });
    }

    const demoMap = await getTemplateDemoMap(true);
    return NextResponse.json({ reset, demoMap });
  } catch (err) {
    if (err instanceof AuthError || err instanceof AuthorizationError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    console.error("[Admin Template Demos DELETE] Error:", err);
    return NextResponse.json(
      { error: "Gagal mereset konfigurasi foto demo." },
      { status: 500 }
    );
  }
}
