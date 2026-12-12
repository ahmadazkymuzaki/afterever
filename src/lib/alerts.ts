import { addDays, differenceInCalendarDays } from "date-fns";
import { prisma } from "@/lib/prisma";
import { reconcileWorkspaceSubscription } from "@/lib/subscriptions";

export async function generateWorkspaceAlerts(workspaceId: string) {
  const now = new Date();
  const nextWeek = addDays(now, 7);

  const [overdueTasks, upcomingPayments, existingAlerts] = await Promise.all([
    prisma.task.findMany({
      where: {
        workspaceId,
        status: { not: "DONE" },
        dueDate: { lt: now },
      },
      take: 5,
    }),
    prisma.vendorPayment.findMany({
      where: {
        workspaceId,
        status: "PENDING",
        dueDate: { gte: now, lte: nextWeek },
      },
      include: { vendor: { select: { name: true } } },
      take: 5,
    }),
    prisma.notification.findMany({
      where: { workspaceId },
      select: { title: true, message: true },
    }),
  ]);

  const existingKeys = new Set(
    existingAlerts.map((n) => `${n.title}::${n.message}`)
  );

  for (const t of overdueTasks) {
    const title = "Tugas Melewati Tenggat";
    const message = `Tugas "${t.title}" telah melewati tenggat waktu.`;
    if (!existingKeys.has(`${title}::${message}`)) {
      await prisma.notification.create({
        data: {
          workspaceId,
          type: "TASK_OVERDUE",
          title,
          message,
          linkUrl: "/app/checklist",
        },
      });
    }
  }

  for (const p of upcomingPayments) {
    const title = "Jatuh Tempo Pembayaran Vendor";
    const message = `Pembayaran "${p.title}" untuk ${p.vendor.name} jatuh tempo dalam 7 hari.`;
    if (!existingKeys.has(`${title}::${message}`)) {
      await prisma.notification.create({
        data: {
          workspaceId,
          type: "PAYMENT_DUE",
          title,
          message,
          linkUrl: "/app/vendors",
        },
      });
    }
  }

  // Subscription expiration & grace period alerts
  const subscription = await reconcileWorkspaceSubscription(workspaceId);
  if (subscription.plan.tier !== "FREE") {
    if (subscription.status === "EXPIRED") {
      const title = "Langganan Telah Berakhir";
      const message = `Paket ${subscription.plan.name} telah berakhir. Seluruh data Anda tetap tersimpan aman—perpanjang untuk mengaktifkan kembali fitur Premium.`;
      if (!existingKeys.has(`${title}::${message}`)) {
        await prisma.notification.create({
          data: {
            workspaceId,
            type: "SUBSCRIPTION_EXPIRED",
            title,
            message,
            linkUrl: "/app/billing/plans",
          },
        });
      }
    } else if (subscription.status === "PAST_DUE") {
      const title = "Masa Tenggang Langganan";
      const message = `Paket ${subscription.plan.name} memasuki masa tenggang. Segera lakukan perpanjangan agar fitur Premium tidak terkunci.`;
      if (!existingKeys.has(`${title}::${message}`)) {
        await prisma.notification.create({
          data: {
            workspaceId,
            type: "SUBSCRIPTION_EXPIRED",
            title,
            message,
            linkUrl: "/app/billing",
          },
        });
      }
    } else if (subscription.status === "ACTIVE" && subscription.expiresAt) {
      const daysLeft = differenceInCalendarDays(subscription.expiresAt, now);
      if (daysLeft >= 0 && daysLeft <= 7) {
        const title = "Langganan Segera Berakhir";
        const message = `Paket ${subscription.plan.name} akan berakhir dalam ${daysLeft} hari. Perpanjang sekarang agar akses tidak terputus.`;
        if (!existingKeys.has(`${title}::${message}`)) {
          await prisma.notification.create({
            data: {
              workspaceId,
              type: "SUBSCRIPTION_EXPIRING",
              title,
              message,
              linkUrl: "/app/billing/plans",
            },
          });
        }
      }
    }
  }
}
