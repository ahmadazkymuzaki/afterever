import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { AuthError, AuthorizationError, requireWorkspaceApi } from "@/lib/auth";
import {
  EntitlementError,
  entitlementErrorResponse,
  requireGuestCapacity,
} from "@/lib/entitlements";
import { FEATURE_KEYS } from "@/lib/saas-defaults";
import { prisma } from "@/lib/prisma";
import { logActivity } from "@/lib/workspace-defaults";

const rowSchema = z.object({
  name: z.string().trim().min(1).max(150),
  category: z
    .enum(["FAMILY", "FRIEND", "COLLEAGUE", "VIP", "NEIGHBOR", "OTHER"])
    .default("FRIEND"),
  whatsapp: z.string().trim().max(30).optional().default(""),
  invitedCount: z.coerce.number().int().min(1).max(20).default(1),
  groupName: z.string().trim().max(80).optional().default(""),
  dietaryRequirements: z.string().trim().max(300).optional().default(""),
});

const MAX_IMPORT_ROWS = 500;

function parseCsvLines(raw: string) {
  const lines = raw
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length === 0) return [];

  const firstLower = lines[0]!.toLowerCase();
  const dataLines = (
    firstLower.startsWith("name") || firstLower.startsWith("nama")
      ? lines.slice(1)
      : lines
  ).slice(0, MAX_IMPORT_ROWS);

  return dataLines.map((line) => {
    const cols = line.split(",").map((c) => c.replace(/^"|"$/g, "").trim());
    const rawCat = (cols[1] || "FRIEND").toUpperCase();
    const validCat = ["FAMILY", "FRIEND", "COLLEAGUE", "VIP", "NEIGHBOR", "OTHER"].includes(rawCat)
      ? rawCat
      : "FRIEND";

    return {
      name: cols[0] ?? "",
      category: validCat,
      whatsapp: cols[2] ?? "",
      invitedCount: Number(cols[3]) || 1,
      groupName: cols[4] ?? "",
      dietaryRequirements: cols[5] ?? "",
    };
  });
}

export async function POST(req: NextRequest) {
  try {
    const { user, workspace } = await requireWorkspaceApi();
    const body = await req.json();
    const rawCsv = String(body.csv ?? "");
    if (rawCsv.length > 512_000) {
      return NextResponse.json(
        { error: "Ukuran data CSV maksimal 500 KB." },
        { status: 400 }
      );
    }

    const parsedRows = parseCsvLines(rawCsv);
    const validRows = parsedRows
      .map((r) => rowSchema.safeParse(r))
      .filter((r): r is { success: true; data: z.infer<typeof rowSchema> } => r.success)
      .map((r) => r.data);

    if (validRows.length === 0) {
      return NextResponse.json(
        { error: "Tidak ada baris tamu yang valid dalam CSV." },
        { status: 400 }
      );
    }

    const cappedRows = validRows.slice(0, MAX_IMPORT_ROWS);
    const entSummary = await requireGuestCapacity(workspace.id, cappedRows.length);

    const createdGuests = await prisma.$transaction(async (tx) => {
      const maxGuests = entSummary.limits.maxGuests;
      if (maxGuests >= 0) {
        const currentCount = await tx.guest.count({
          where: { workspaceId: workspace.id },
        });
        if (currentCount + cappedRows.length > maxGuests) {
          throw new EntitlementError(
            `Batas maksimal ${maxGuests} tamu untuk paket ${entSummary.effectivePlan.name} tidak mencukupi.`,
            FEATURE_KEYS.MAX_GUESTS
          );
        }
      }

      const groupCache = new Map<string, string>();
      const existingGroups = await tx.guestGroup.findMany({
        where: { workspaceId: workspace.id },
      });
      for (const g of existingGroups) {
        groupCache.set(g.name.toLowerCase(), g.id);
      }

      const results = [];
      for (const row of cappedRows) {
        let groupId: string | null = null;
        if (row.groupName) {
          const cached = groupCache.get(row.groupName.toLowerCase());
          if (cached) {
            groupId = cached;
          } else {
            const grp = await tx.guestGroup.create({
              data: {
                workspaceId: workspace.id,
                name: row.groupName,
                side: "SHARED",
              },
            });
            groupCache.set(row.groupName.toLowerCase(), grp.id);
            groupId = grp.id;
          }
        }

        const token = crypto.randomBytes(12).toString("hex");
        const qrPayload = `EA-${workspace.id.slice(0, 8)}-${token}`;

        const guest = await tx.guest.create({
          data: {
            workspaceId: workspace.id,
            groupId,
            name: row.name,
            category: row.category,
            whatsapp: row.whatsapp || null,
            phone: row.whatsapp || null,
            invitedCount: row.invitedCount,
            dietaryRequirements: row.dietaryRequirements || null,
          },
        });

        await tx.guestInvitation.create({
          data: {
            workspaceId: workspace.id,
            guestId: guest.id,
            token,
            qrPayload,
          },
        });

        await tx.invitationToken.create({
          data: {
            workspaceId: workspace.id,
            guestId: guest.id,
            token,
          },
        });

        const full = await tx.guest.findUniqueOrThrow({
          where: { id: guest.id },
          include: { group: true, guestInvitation: true },
        });
        results.push(full);
      }

      return results;
    });

    await logActivity(
      workspace.id,
      user.id,
      "CREATE",
      "GUEST",
      null,
      `Mengimpor ${createdGuests.length} tamu via CSV`
    );

    return NextResponse.json(
      { importedCount: createdGuests.length, guests: createdGuests },
      { status: 201 }
    );
  } catch (err) {
    if (err instanceof EntitlementError) {
      return entitlementErrorResponse(err);
    }
    if (err instanceof AuthError || err instanceof AuthorizationError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    console.error("[Guests Import] Error:", err);
    return NextResponse.json({ error: "Gagal mengimpor CSV tamu." }, { status: 500 });
  }
}
