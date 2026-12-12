import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { prisma, ensureSqlitePragmas } from "@/lib/prisma";
import {
  AuthError,
  AuthorizationError,
  generateSecureToken,
  hashToken,
} from "@/lib/auth";
import {
  buildClearCookieOptions,
  buildSessionCookieOptions,
  logAuthDiagnostic,
} from "@/lib/cookie-security";
import { redactForLog } from "@/lib/security-log";

export const ADMIN_SESSION_COOKIE_NAME = "everafter_admin_session";
const ADMIN_SESSION_DURATION_HOURS = 12;

async function resolveAdminRequestHeaders(
  explicitHeaders?: Headers | null
): Promise<Headers | null> {
  if (explicitHeaders) return explicitHeaders;
  try {
    return await headers();
  } catch {
    return null;
  }
}

export async function createAdminSession(
  adminId: string,
  meta: {
    mfaVerified: boolean;
    userAgent?: string | null;
    ipAddress?: string | null;
    requestHeaders?: Headers | null;
    requestUrl?: string | null;
  }
) {
  await ensureSqlitePragmas();
  const rawToken = generateSecureToken(32);
  const tokenHash = hashToken(rawToken);
  const expiresAt = new Date(
    Date.now() + ADMIN_SESSION_DURATION_HOURS * 60 * 60 * 1000
  );

  await prisma.adminSession.create({
    data: {
      adminId,
      tokenHash,
      mfaVerified: meta.mfaVerified,
      userAgent: meta.userAgent ?? null,
      ipAddress: meta.ipAddress ?? null,
      expiresAt,
    },
  });

  const resolvedHeaders = await resolveAdminRequestHeaders(meta.requestHeaders);
  const cookieStore = await cookies();
  cookieStore.set(
    ADMIN_SESSION_COOKIE_NAME,
    rawToken,
    buildSessionCookieOptions(expiresAt, resolvedHeaders, meta.requestUrl)
  );

  logAuthDiagnostic({
    event: "ADMIN_SESSION_CREATED",
    actorId: adminId,
    ip: meta.ipAddress,
    path: "createAdminSession",
    reqHeaders: resolvedHeaders,
    reqUrl: meta.requestUrl,
    detail: { mfaVerified: meta.mfaVerified, sessionCreated: true },
  });

  return { rawToken, expiresAt };
}

export async function destroyAdminSession(meta?: {
  requestHeaders?: Headers | null;
  requestUrl?: string | null;
  ipAddress?: string | null;
}) {
  const cookieStore = await cookies();
  const rawToken = cookieStore.get(ADMIN_SESSION_COOKIE_NAME)?.value;

  if (rawToken) {
    const tokenHash = hashToken(rawToken);
    await prisma.adminSession.deleteMany({
      where: { tokenHash },
    });
  }

  const resolvedHeaders = await resolveAdminRequestHeaders(meta?.requestHeaders);
  cookieStore.set(
    ADMIN_SESSION_COOKIE_NAME,
    "",
    buildClearCookieOptions(resolvedHeaders, meta?.requestUrl)
  );

  logAuthDiagnostic({
    event: "ADMIN_SESSION_DESTROYED",
    ip: meta?.ipAddress,
    path: "destroyAdminSession",
    reqHeaders: resolvedHeaders,
    reqUrl: meta?.requestUrl,
    detail: { hadToken: Boolean(rawToken) },
  });
}

export async function getAdminFromSessionToken(rawToken: string) {
  await ensureSqlitePragmas();
  if (!rawToken) return null;

  const tokenHash = hashToken(rawToken);
  const session = await prisma.adminSession.findUnique({
    where: { tokenHash },
    include: {
      admin: {
        include: {
          user: {
            select: {
              id: true,
              email: true,
              name: true,
              status: true,
            },
          },
        },
      },
    },
  });

  if (!session) return null;

  if (session.expiresAt.getTime() < Date.now()) {
    await prisma.adminSession
      .delete({ where: { id: session.id } })
      .catch(() => {});
    return null;
  }

  if (
    !session.admin.isActive ||
    session.admin.role !== "SUPER_ADMIN" ||
    session.admin.user.status === "SUSPENDED"
  ) {
    return null;
  }

  return session;
}

export async function getCurrentAdminSession() {
  const cookieStore = await cookies();
  const rawToken = cookieStore.get(ADMIN_SESSION_COOKIE_NAME)?.value;
  if (!rawToken) return null;
  return getAdminFromSessionToken(rawToken);
}

export async function requireSuperAdminPage() {
  const session = await getCurrentAdminSession();
  if (!session) {
    redirect("/admin/login");
  }
  if (session.admin.mfaEnabled && !session.mfaVerified) {
    redirect("/admin/login?mfa=required");
  }
  return {
    session,
    admin: session.admin,
    user: session.admin.user,
  };
}

export async function requireSuperAdminApi() {
  const session = await getCurrentAdminSession();
  if (!session) {
    throw new AuthError("Autentikasi Super Admin diperlukan.", 401);
  }
  if (session.admin.mfaEnabled && !session.mfaVerified) {
    throw new AuthorizationError(
      "Verifikasi MFA dua langkah diperlukan sebelum mengakses API admin.",
      403
    );
  }
  return {
    session,
    admin: session.admin,
    user: session.admin.user,
  };
}

/**
 * Enforces that Super Admin MFA (TOTP) is both enabled on the account and verified
 * in the current admin session before modifying or rotating encrypted platform secrets.
 */
export async function requireSuperAdminMfaApi() {
  const ctx = await requireSuperAdminApi();
  if (!ctx.admin.mfaEnabled || !ctx.session.mfaVerified) {
    throw new AuthorizationError(
      "MFA TOTP wajib diaktifkan dan terverifikasi untuk mengelola kredensial rahasia platform. Aktifkan MFA pada tab Keamanan terlebih dahulu.",
      403
    );
  }
  return ctx;
}

export async function logPlatformAudit(params: {
  actorUserId?: string | null;
  actorEmail?: string | null;
  action: string;
  targetType: string;
  targetId?: string | null;
  summary: string;
  metadata?: Record<string, unknown>;
  ipAddress?: string | null;
}) {
  await prisma.platformAuditLog.create({
    data: {
      actorUserId: params.actorUserId ?? null,
      actorEmail: params.actorEmail ?? null,
      action: params.action,
      targetType: params.targetType,
      targetId: params.targetId ?? null,
      summary: params.summary,
      metadataJson: params.metadata
        ? JSON.stringify(redactForLog(params.metadata))
        : null,
      ipAddress: params.ipAddress ?? null,
    },
  });
}
