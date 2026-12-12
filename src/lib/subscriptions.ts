import { addDays } from "date-fns";
import type { Prisma } from "@prisma/client";
import { dispatchPlatformNotification } from "@/lib/notifications/dispatcher";
import { prisma } from "@/lib/prisma";
import { ensureDefaultPlansAndSettings } from "@/lib/saas-defaults";
import { logActivity } from "@/lib/workspace-defaults";

type DbClient = Prisma.TransactionClient | typeof prisma;

export async function reconcileWorkspaceSubscription(workspaceId: string) {
  await ensureDefaultPlansAndSettings();

  let current = await prisma.subscription.findFirst({
    where: { workspaceId, isCurrent: true },
    include: {
      plan: {
        include: { entitlements: true },
      },
    },
    orderBy: { createdAt: "desc" },
  });

  if (!current) {
    const freePlan = await prisma.subscriptionPlan.findUniqueOrThrow({
      where: { code: "FREE" },
      include: { entitlements: true },
    });
    current = await prisma.subscription.create({
      data: {
        workspaceId,
        planId: freePlan.id,
        status: "ACTIVE",
        isCurrent: true,
        startedAt: new Date(),
      },
      include: {
        plan: {
          include: { entitlements: true },
        },
      },
    });
    return current;
  }

  const now = new Date();
  let nextStatus: string | null = null;

  if (current.status === "TRIAL") {
    const endBoundary = current.trialEndsAt ?? current.expiresAt;
    if (endBoundary && now > endBoundary) {
      nextStatus = "EXPIRED";
    }
  } else if (current.status === "ACTIVE") {
    if (current.expiresAt && now > current.expiresAt) {
      if (current.gracePeriodEndsAt && now <= current.gracePeriodEndsAt) {
        nextStatus = "PAST_DUE";
      } else {
        nextStatus = "EXPIRED";
      }
    }
  } else if (current.status === "PAST_DUE") {
    if (!current.gracePeriodEndsAt || now > current.gracePeriodEndsAt) {
      nextStatus = "EXPIRED";
    }
  }

  if (nextStatus && nextStatus !== current.status) {
    current = await prisma.subscription.update({
      where: { id: current.id },
      data: { status: nextStatus },
      include: {
        plan: {
          include: { entitlements: true },
        },
      },
    });

    if (nextStatus === "PAST_DUE") {
      const owner = await prisma.workspaceMember.findFirst({
        where: { workspaceId, role: "OWNER" },
        include: {
          workspace: { select: { name: true } },
          user: { select: { id: true, email: true, name: true, profile: { select: { phone: true } } } },
        },
      });
      if (owner) {
        void dispatchPlatformNotification({
          event: "subscription_expiring",
          email: owner.user.email,
          phone: owner.user.profile?.phone,
          recipientName: owner.user.name,
          workspaceId,
          userId: owner.user.id,
          data: {
            planName: current.plan.name,
            workspaceName: owner.workspace.name,
            graceEndDate: current.gracePeriodEndsAt
              ? current.gracePeriodEndsAt.toLocaleDateString("id-ID")
              : "-",
          },
        });
      }
    }
  }

  return current;
}

export async function activateSubscriptionForWorkspace(
  client: DbClient,
  params: {
    workspaceId: string;
    planId: string;
    status?: "TRIAL" | "ACTIVE";
    startAt?: Date;
    autoRenew?: boolean;
  }
) {
  const plan = await client.subscriptionPlan.findUniqueOrThrow({
    where: { id: params.planId },
  });

  const now = params.startAt ?? new Date();
  const status = params.status ?? "ACTIVE";

  await client.subscription.updateMany({
    where: { workspaceId: params.workspaceId, isCurrent: true },
    data: { isCurrent: false },
  });

  let trialEndsAt: Date | null = null;
  let expiresAt: Date | null = null;
  let renewsAt: Date | null = null;
  let gracePeriodEndsAt: Date | null = null;

  if (status === "TRIAL" && plan.trialDays > 0) {
    trialEndsAt = addDays(now, plan.trialDays);
    expiresAt = trialEndsAt;
    gracePeriodEndsAt =
      plan.gracePeriodDays > 0 ? addDays(expiresAt, plan.gracePeriodDays) : null;
  } else if (plan.billingInterval !== "LIFETIME" && plan.durationDays) {
    expiresAt = addDays(now, plan.durationDays);
    renewsAt = expiresAt;
    gracePeriodEndsAt =
      plan.gracePeriodDays > 0 ? addDays(expiresAt, plan.gracePeriodDays) : null;
  }

  return client.subscription.create({
    data: {
      workspaceId: params.workspaceId,
      planId: plan.id,
      status,
      isCurrent: true,
      startedAt: now,
      trialEndsAt,
      expiresAt,
      renewsAt,
      gracePeriodEndsAt,
      autoRenew: Boolean(params.autoRenew),
    },
    include: {
      plan: {
        include: { entitlements: true },
      },
    },
  });
}

export async function cancelWorkspaceSubscription(
  workspaceId: string,
  userId: string,
  reason?: string
) {
  const current = await reconcileWorkspaceSubscription(workspaceId);
  if (current.plan.tier === "FREE") {
    throw new Error("Paket Gratis tidak dapat dibatalkan.");
  }
  if (current.status === "CANCELLED" || current.status === "EXPIRED") {
    return current;
  }

  const updated = await prisma.subscription.update({
    where: { id: current.id },
    data: {
      status: "CANCELLED",
      cancelledAt: new Date(),
      cancelReason: reason?.trim() || "Dibatalkan oleh Owner workspace",
      autoRenew: false,
    },
    include: {
      plan: {
        include: { entitlements: true },
      },
    },
  });

  await logActivity(
    workspaceId,
    userId,
    "UPDATE",
    "SUBSCRIPTION",
    updated.id,
    `Membatalkan langganan paket ${updated.plan.name}. Data tetap tersimpan aman.`
  );

  return updated;
}

export async function downgradeWorkspaceToFree(
  workspaceId: string,
  userId: string,
  reason?: string
) {
  await ensureDefaultPlansAndSettings();
  const freePlan = await prisma.subscriptionPlan.findUniqueOrThrow({
    where: { code: "FREE" },
  });

  const sub = await prisma.$transaction(async (tx) => {
    const existing = await tx.subscription.findFirst({
      where: { workspaceId, isCurrent: true },
      include: { plan: true },
    });
    if (existing && existing.plan.code === "FREE" && existing.status === "ACTIVE") {
      return existing;
    }

    if (existing) {
      await tx.subscription.update({
        where: { id: existing.id },
        data: {
          isCurrent: false,
          cancelReason: reason?.trim() || "Downgrade ke paket Gratis",
        },
      });
    }

    return activateSubscriptionForWorkspace(tx, {
      workspaceId,
      planId: freePlan.id,
      status: "ACTIVE",
    });
  });

  await logActivity(
    workspaceId,
    userId,
    "UPDATE",
    "SUBSCRIPTION",
    sub.id,
    "Mengubah paket langganan ke Gratis (Free). Seluruh data tetap tersimpan."
  );

  return sub;
}
