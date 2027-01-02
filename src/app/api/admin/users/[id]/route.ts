import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { AuthError, AuthorizationError } from "@/lib/auth";
import { logPlatformAudit, requireSuperAdminApi } from "@/lib/admin-auth";
import { IMAGE_VARIANT_WIDTHS, variantStorageKey } from "@/lib/media/image-variants";
import { prisma } from "@/lib/prisma";
import { getClientIp } from "@/lib/rate-limit";
import { extractStoredFileIdFromUrl, storageProvider } from "@/lib/storage";

const patchSchema = z.object({
  status: z.enum(["ACTIVE", "SUSPENDED"]),
  suspendedReason: z.string().trim().max(300).optional(),
});

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { user: actor } = await requireSuperAdminApi();
    const { id } = await context.params;

    if (id === actor.id) {
      return NextResponse.json(
        { error: "Super Admin tidak dapat menangguhkan akunnya sendiri." },
        { status: 400 }
      );
    }

    const body = await req.json();
    const parsed = patchSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Status pengguna tidak valid." }, { status: 400 });
    }

    const target = await prisma.user.findUnique({ where: { id } });
    if (!target) {
      return NextResponse.json({ error: "Pengguna tidak ditemukan." }, { status: 404 });
    }

    const isSuspend = parsed.data.status === "SUSPENDED";
    const updated = await prisma.$transaction(async (tx) => {
      const next = await tx.user.update({
        where: { id },
        data: {
          status: parsed.data.status,
          suspendedAt: isSuspend ? new Date() : null,
          suspendedReason: isSuspend
            ? parsed.data.suspendedReason || "Ditangguhkan oleh Super Admin"
            : null,
        },
        select: {
          id: true,
          name: true,
          email: true,
          status: true,
          suspendedAt: true,
          suspendedReason: true,
        },
      });

      if (isSuspend) {
        await tx.accountSession.deleteMany({ where: { userId: id } });
        await tx.adminSession.deleteMany({ where: { admin: { userId: id } } });
      }

      return next;
    });

    await logPlatformAudit({
      actorUserId: actor.id,
      actorEmail: actor.email,
      action: isSuspend ? "SUSPEND_USER" : "ACTIVATE_USER",
      targetType: "USER",
      targetId: id,
      summary: isSuspend
        ? `Menangguhkan akun ${updated.email} (${updated.suspendedReason})`
        : `Mengaktifkan kembali akun ${updated.email}`,
      ipAddress: getClientIp(req.headers),
    });

    return NextResponse.json({ user: updated });
  } catch (err) {
    if (err instanceof AuthError || err instanceof AuthorizationError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: "Gagal memperbarui status pengguna." },
      { status: 500 }
    );
  }
}

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { user: actor } = await requireSuperAdminApi();
    const { id } = await context.params;

    if (id === actor.id) {
      return NextResponse.json(
        { error: "Super Admin tidak dapat menghapus akunnya sendiri." },
        { status: 400 }
      );
    }

    const target = await prisma.user.findUnique({
      where: { id },
      include: {
        profile: true,
        platformAdmin: true,
        workspaceMemberships: {
          include: {
            workspace: {
              include: {
                members: true,
                storedFiles: { select: { id: true, storageKey: true } },
              },
            },
          },
        },
      },
    });

    if (!target) {
      return NextResponse.json({ error: "Pengguna tidak ditemukan." }, { status: 404 });
    }

    if (target.platformAdmin?.isActive) {
      return NextResponse.json(
        { error: "Akun Super Admin aktif tidak dapat dihapus." },
        { status: 400 }
      );
    }

    const soleWorkspaces = target.workspaceMemberships
      .filter((m) => m.workspace.members.length <= 1)
      .map((m) => m.workspace);

    const sharedOwnershipMemberships = target.workspaceMemberships.filter(
      (m) => m.workspace.members.length > 1 && m.role === "OWNER"
    );

    // Collect physical storage keys to remove after transaction succeeds
    const storageKeysToDelete = new Set<string>();
    for (const ws of soleWorkspaces) {
      for (const f of ws.storedFiles) {
        storageKeysToDelete.add(f.storageKey);
      }
    }

    const avatarFileId = extractStoredFileIdFromUrl(target.profile?.avatarUrl);
    if (avatarFileId) {
      const avatarStored = await prisma.storedFile.findUnique({
        where: { id: avatarFileId },
        select: { id: true, storageKey: true },
      });
      if (avatarStored) {
        storageKeysToDelete.add(avatarStored.storageKey);
      }
    }

    await prisma.$transaction(async (tx) => {
      // Promote remaining partner to OWNER on shared workspaces so workspace isn't left ownerless
      for (const m of sharedOwnershipMemberships) {
        const remainingPartner = m.workspace.members.find((mem) => mem.userId !== id);
        if (remainingPartner) {
          await tx.workspaceMember.update({
            where: { id: remainingPartner.id },
            data: { role: "OWNER" },
          });
        }
      }

      // Delete sole-member workspaces (cascades all wedding data, invitations, & stored_files rows)
      if (soleWorkspaces.length > 0) {
        await tx.weddingWorkspace.deleteMany({
          where: { id: { in: soleWorkspaces.map((w) => w.id) } },
        });
      }

      if (avatarFileId) {
        await tx.storedFile.deleteMany({ where: { id: avatarFileId } });
      }

      await tx.user.delete({ where: { id } });
    });

    // Clean up physical files + cached WebP variants from STORAGE_ROOT
    for (const key of storageKeysToDelete) {
      await storageProvider.delete(key);
      await Promise.all(
        IMAGE_VARIANT_WIDTHS.map((w) =>
          storageProvider.delete(variantStorageKey(key, w))
        )
      );
    }

    const deletedWsNames = soleWorkspaces.map((w) => w.name);

    await logPlatformAudit({
      actorUserId: actor.id,
      actorEmail: actor.email,
      action: "DELETE_USER",
      targetType: "USER",
      targetId: id,
      summary:
        deletedWsNames.length > 0
          ? `Menghapus permanen pengguna "${target.name}" (${target.email}) beserta workspace "${deletedWsNames.join(", ")}"`
          : `Menghapus permanen pengguna "${target.name}" (${target.email})`,
      metadata: {
        deletedEmail: target.email,
        deletedWorkspaces: deletedWsNames,
        deletedFilesCount: storageKeysToDelete.size,
      },
      ipAddress: getClientIp(req.headers),
    });

    return NextResponse.json({
      deleted: true,
      deletedUserId: id,
      deletedWorkspacesCount: soleWorkspaces.length,
      deletedFilesCount: storageKeysToDelete.size,
    });
  } catch (err) {
    if (err instanceof AuthError || err instanceof AuthorizationError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    console.error("[Admin Users DELETE] Error:", err);
    return NextResponse.json(
      { error: "Gagal menghapus pengguna." },
      { status: 500 }
    );
  }
}
