import crypto from "crypto";
import bcrypt from "bcryptjs";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import {
  buildClearCookieOptions,
  buildSessionCookieOptions,
  logAuthDiagnostic,
} from "@/lib/cookie-security";
import { prisma, ensureSqlitePragmas } from "@/lib/prisma";
import { logSecurityEvent } from "@/lib/security-log";

export const SESSION_COOKIE_NAME = "everafter_session";
const SESSION_DURATION_DAYS = 14;
const BCRYPT_ROUNDS = 12;

export function getSessionSecret(): string {
  const raw = process.env.SESSION_SECRET?.trim() ?? "";
  if (process.env.NODE_ENV === "production") {
    if (raw.length < 32) {
      throw new Error(
        "SESSION_SECRET wajib dikonfigurasi minimal 32 karakter pada environment production."
      );
    }
    if (/replace-with|change-?me|dev-secret|fallback|example/i.test(raw)) {
      logSecurityEvent({
        level: "error",
        category: "CRYPTO",
        event: "SESSION_SECRET_PLACEHOLDER_REJECTED",
        detail: {
          message:
            "SESSION_SECRET terdeteksi menggunakan nilai placeholder. Gunakan secret acak pada production.",
        },
      });
      throw new Error(
        "SESSION_SECRET tidak boleh menggunakan nilai placeholder pada environment production."
      );
    }
    return raw;
  }
  return raw || "everafter-fallback-dev-secret";
}

export class AuthError extends Error {
  status: number;
  constructor(message = "Sesi tidak valid. Silakan masuk kembali.", status = 401) {
    super(message);
    this.name = "AuthError";
    this.status = status;
  }
}

export class AuthorizationError extends Error {
  status: number;
  constructor(message = "Anda tidak memiliki akses ke workspace ini.", status = 403) {
    super(message);
    this.name = "AuthorizationError";
    this.status = status;
  }
}

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, BCRYPT_ROUNDS);
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

export function generateSecureToken(bytes = 32): string {
  return crypto.randomBytes(bytes).toString("hex");
}

export function hashToken(rawToken: string): string {
  const secret = getSessionSecret();
  return crypto.createHmac("sha256", secret).update(rawToken).digest("hex");
}

async function resolveRequestHeaders(
  explicitHeaders?: Headers | null
): Promise<Headers | null> {
  if (explicitHeaders) return explicitHeaders;
  try {
    return await headers();
  } catch {
    return null;
  }
}

export async function createSession(
  userId: string,
  meta?: {
    userAgent?: string | null;
    ipAddress?: string | null;
    requestHeaders?: Headers | null;
    requestUrl?: string | null;
  }
): Promise<{ rawToken: string; expiresAt: Date }> {
  await ensureSqlitePragmas();
  const rawToken = generateSecureToken(32);
  const tokenHash = hashToken(rawToken);
  const expiresAt = new Date(Date.now() + SESSION_DURATION_DAYS * 24 * 60 * 60 * 1000);

  await prisma.accountSession.create({
    data: {
      userId,
      tokenHash,
      userAgent: meta?.userAgent ?? null,
      ipAddress: meta?.ipAddress ?? null,
      expiresAt,
    },
  });

  const resolvedHeaders = await resolveRequestHeaders(meta?.requestHeaders);
  const cookieStore = await cookies();
  cookieStore.set(
    SESSION_COOKIE_NAME,
    rawToken,
    buildSessionCookieOptions(expiresAt, resolvedHeaders, meta?.requestUrl)
  );

  logAuthDiagnostic({
    event: "AUTH_SESSION_CREATED",
    actorId: userId,
    ip: meta?.ipAddress,
    path: "createSession",
    reqHeaders: resolvedHeaders,
    reqUrl: meta?.requestUrl,
    detail: { sessionCreated: true },
  });

  return { rawToken, expiresAt };
}

export async function destroySession(meta?: {
  requestHeaders?: Headers | null;
  requestUrl?: string | null;
  ipAddress?: string | null;
}): Promise<void> {
  const cookieStore = await cookies();
  const rawToken = cookieStore.get(SESSION_COOKIE_NAME)?.value;

  if (rawToken) {
    const tokenHash = hashToken(rawToken);
    await prisma.accountSession.deleteMany({
      where: { tokenHash },
    });
  }

  const resolvedHeaders = await resolveRequestHeaders(meta?.requestHeaders);
  cookieStore.set(
    SESSION_COOKIE_NAME,
    "",
    buildClearCookieOptions(resolvedHeaders, meta?.requestUrl)
  );

  logAuthDiagnostic({
    event: "AUTH_SESSION_DESTROYED",
    ip: meta?.ipAddress,
    path: "destroySession",
    reqHeaders: resolvedHeaders,
    reqUrl: meta?.requestUrl,
    detail: { hadToken: Boolean(rawToken) },
  });
}

export async function getUserFromSessionToken(rawToken: string) {
  await ensureSqlitePragmas();
  if (!rawToken) return null;

  const tokenHash = hashToken(rawToken);
  const session = await prisma.accountSession.findUnique({
    where: { tokenHash },
    include: {
      user: {
        include: {
          profile: true,
        },
      },
    },
  });

  if (!session) return null;

  if (session.expiresAt.getTime() < Date.now()) {
    await prisma.accountSession.delete({ where: { id: session.id } }).catch(() => {});
    return null;
  }

  if (session.user.status === "SUSPENDED") {
    return null;
  }

  return session.user;
}

export async function getCurrentUser() {
  const cookieStore = await cookies();
  const rawToken = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!rawToken) return null;
  return getUserFromSessionToken(rawToken);
}

export async function requireUserPage() {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login");
  }
  return user;
}

export async function requireUserApi() {
  const user = await getCurrentUser();
  if (!user) {
    throw new AuthError("Autentikasi diperlukan.", 401);
  }
  return user;
}

export async function getActiveWorkspaceForUser(userId: string) {
  await ensureSqlitePragmas();
  const membership = await prisma.workspaceMember.findFirst({
    where: { userId },
    orderBy: { joinedAt: "asc" },
    include: {
      workspace: {
        include: {
          weddingProfile: true,
          members: {
            include: {
              user: {
                select: {
                  id: true,
                  name: true,
                  email: true,
                  profile: {
                    select: { avatarUrl: true, phone: true },
                  },
                },
              },
            },
          },
        },
      },
    },
  });

  if (!membership) return null;

  return {
    role: membership.role as "OWNER" | "PARTNER",
    membership,
    workspace: membership.workspace,
    weddingProfile: membership.workspace.weddingProfile,
  };
}

export async function requireWorkspacePage() {
  const user = await requireUserPage();
  const active = await getActiveWorkspaceForUser(user.id);
  if (!active) {
    redirect("/onboarding");
  }
  if (active.workspace.status === "SUSPENDED") {
    redirect("/login?suspended=workspace");
  }
  return { user, ...active };
}

export async function requireWorkspaceApi() {
  const user = await requireUserApi();
  const active = await getActiveWorkspaceForUser(user.id);
  if (!active) {
    throw new AuthorizationError("Workspace pernikahan belum dibuat. Selesaikan onboarding terlebih dahulu.", 403);
  }
  if (active.workspace.status === "SUSPENDED") {
    throw new AuthorizationError(
      "Workspace pernikahan ini sedang ditangguhkan oleh administrator platform.",
      403
    );
  }
  return { user, ...active };
}

export async function assertWorkspaceAccess(userId: string, workspaceId: string) {
  const membership = await prisma.workspaceMember.findUnique({
    where: {
      workspaceId_userId: { workspaceId, userId },
    },
  });
  if (!membership) {
    throw new AuthorizationError("Akses ditolak: Anda bukan anggota workspace ini.", 403);
  }
  return membership;
}

export async function createAuthToken(
  userId: string,
  type: "EMAIL_VERIFY" | "PASSWORD_RESET",
  ttlMinutes = 60
): Promise<{ rawToken: string; expiresAt: Date }> {
  const rawToken = generateSecureToken(24);
  const tokenHash = hashToken(rawToken);
  const expiresAt = new Date(Date.now() + ttlMinutes * 60 * 1000);

  await prisma.authToken.create({
    data: {
      userId,
      type,
      tokenHash,
      expiresAt,
    },
  });

  return { rawToken, expiresAt };
}

export async function consumeAuthToken(
  rawToken: string,
  type: "EMAIL_VERIFY" | "PASSWORD_RESET"
) {
  const tokenHash = hashToken(rawToken);
  const record = await prisma.authToken.findUnique({
    where: { tokenHash },
    include: { user: true },
  });

  if (!record || record.type !== type || record.usedAt !== null) {
    return null;
  }

  if (record.expiresAt.getTime() < Date.now()) {
    return null;
  }

  const claimed = await prisma.authToken.updateMany({
    where: { id: record.id, usedAt: null },
    data: { usedAt: new Date() },
  });
  if (claimed.count !== 1) {
    return null;
  }

  return record;
}
