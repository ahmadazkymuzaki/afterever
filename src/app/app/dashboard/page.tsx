import Link from "next/link";
import {
  ArrowRight,
  CalendarDays,
  CheckCircle2,
  Clock,
  Gem,
  Heart,
  PiggyBank,
  Store,
  Users,
  Wallet,
} from "lucide-react";
import { requireWorkspacePage } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { formatDateID, formatDateTimeID, formatIDR } from "@/lib/utils";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { StatCard } from "@/components/ui/stat-card";
import { Avatar } from "@/components/ui/avatar";
import { LiveCountdown } from "@/components/app/live-countdown";
import { DashboardCharts } from "@/components/app/dashboard-charts";

export default async function DashboardPage() {
  const { workspace, weddingProfile } = await requireWorkspacePage();

  const [
    tasks,
    budget,
    budgetCategories,
    transactions,
    savingsGoal,
    savingsContributions,
    vendors,
    vendorPayments,
    guests,
    upcomingEvents,
    activities,
    dowryItems,
  ] = await Promise.all([
    prisma.task.findMany({
      where: { workspaceId: workspace.id },
      orderBy: { dueDate: "asc" },
    }),
    prisma.budget.findUnique({ where: { workspaceId: workspace.id } }),
    prisma.budgetCategory.findMany({
      where: { workspaceId: workspace.id },
      orderBy: { plannedAmount: "desc" },
    }),
    prisma.transaction.findMany({
      where: { workspaceId: workspace.id, type: "EXPENSE" },
    }),
    prisma.savingsGoal.findUnique({ where: { workspaceId: workspace.id } }),
    prisma.savingsContribution.findMany({
      where: { workspaceId: workspace.id },
    }),
    prisma.vendor.findMany({ where: { workspaceId: workspace.id } }),
    prisma.vendorPayment.findMany({ where: { workspaceId: workspace.id } }),
    prisma.guest.findMany({ where: { workspaceId: workspace.id } }),
    prisma.weddingEvent.findMany({
      where: {
        workspaceId: workspace.id,
        startAt: { gte: new Date() },
      },
      orderBy: { startAt: "asc" },
      take: 5,
    }),
    prisma.activityLog.findMany({
      where: { workspaceId: workspace.id },
      orderBy: { createdAt: "desc" },
      take: 6,
      include: {
        user: { select: { name: true } },
      },
    }),
    prisma.dowryItem.findMany({ where: { workspaceId: workspace.id } }),
  ]);

  const totalTasks = tasks.length;
  const doneTasks = tasks.filter((t) => t.status === "DONE").length;
  const taskProgress = totalTasks > 0 ? Math.round((doneTasks / totalTasks) * 100) : 0;
  const upcomingTasks = tasks.filter((t) => t.status !== "DONE").slice(0, 4);

  const totalBudget = budget?.totalBudget ?? 0;
  const actualExpense = transactions.reduce((sum, tx) => sum + tx.amount, 0);
  const remainingBudget = totalBudget - actualExpense;

  const actualByCategory = new Map<string, number>();
  for (const tx of transactions) {
    if (!tx.budgetCategoryId) continue;
    actualByCategory.set(
      tx.budgetCategoryId,
      (actualByCategory.get(tx.budgetCategoryId) ?? 0) + tx.amount
    );
  }

  const topBudgetChartData = budgetCategories.slice(0, 6).map((cat) => ({
    name: cat.name.length > 12 ? `${cat.name.slice(0, 11)}…` : cat.name,
    planned: cat.plannedAmount,
    actual: actualByCategory.get(cat.id) ?? 0,
  }));

  const savingsTarget = savingsGoal?.targetAmount ?? totalBudget;
  const currentSavings = savingsGoal?.currentAmount ?? 0;
  const savingsPercent =
    savingsTarget > 0
      ? Math.min(100, Math.round((currentSavings / savingsTarget) * 100))
      : 0;
  const remainingSavingsTarget = Math.max(0, savingsTarget - currentSavings);

  const contributorTotals = new Map<string, number>();
  for (const c of savingsContributions) {
    contributorTotals.set(
      c.contributor,
      (contributorTotals.get(c.contributor) ?? 0) + c.amount
    );
  }
  const savingsBreakdownData = Array.from(contributorTotals.entries()).map(
    ([name, value]) => ({ name, value })
  );

  const paidVendorCount = vendorPayments.filter((p) => p.status === "PAID").length;
  const pendingVendorAmount = vendorPayments
    .filter((p) => p.status !== "PAID")
    .reduce((sum, p) => sum + p.amount, 0);

  const totalInvited = guests.reduce((sum, g) => sum + g.invitedCount, 0);
  const attendingGuests = guests
    .filter((g) => g.rsvpStatus === "ATTENDING")
    .reduce((sum, g) => sum + (g.attendingCount || g.invitedCount), 0);
  const pendingGuests = guests.filter((g) => g.rsvpStatus === "PENDING").length;

  return (
    <div className="space-y-6">
      {/* Couple Hero Banner */}
      <Card className="overflow-hidden border-[#E8DFD3] bg-gradient-to-r from-white via-[#FAF8F5] to-[#EBF1EC]/60 p-6">
        <div className="flex flex-col gap-5 md:flex-row md:items-center md:justify-between">
          <div className="flex items-center gap-4">
            <div className="flex -space-x-3">
              <Avatar
                src={weddingProfile?.partner1PhotoUrl}
                name={weddingProfile?.partner1Name ?? "P1"}
                size="lg"
                className="ring-2 ring-white"
              />
              <Avatar
                src={weddingProfile?.partner2PhotoUrl}
                name={weddingProfile?.partner2Name ?? "P2"}
                size="lg"
                className="ring-2 ring-white"
              />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <Badge>
                  <Heart className="h-3 w-3" />
                  {weddingProfile?.concept || "Persiapan Pernikahan"}
                </Badge>
                {weddingProfile?.registrationType && (
                  <Badge variant="secondary">
                    Pencatatan {weddingProfile.registrationType}
                  </Badge>
                )}
              </div>
              <h1 className="mt-2 font-display text-3xl font-semibold text-[#1F2421]">
                {weddingProfile
                  ? `${weddingProfile.partner1Name} & ${weddingProfile.partner2Name}`
                  : workspace.name}
              </h1>
              <p className="mt-0.5 text-sm text-[#647068]">
                {weddingProfile?.weddingDate
                  ? `${formatDateID(weddingProfile.weddingDate)} · ${weddingProfile.venueName || weddingProfile.city || "Lokasi belum ditentukan"}`
                  : "Tanggal pernikahan belum ditetapkan"}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <LiveCountdown
              targetDate={weddingProfile?.weddingDate?.toISOString() ?? null}
            />
            <Link href="/app/wedding-profile">
              <Button variant="outline" size="sm">
                Edit Profil
              </Button>
            </Link>
          </div>
        </div>

        <div className="mt-5 space-y-2 border-t border-[#EFEAE2] pt-4">
          <div className="flex items-center justify-between text-xs font-medium">
            <span className="text-[#647068]">Progres Persiapan Keseluruhan</span>
            <span className="text-[#476251]">
              {taskProgress}% ({doneTasks} dari {totalTasks} tugas selesai)
            </span>
          </div>
          <Progress value={taskProgress} />
        </div>
      </Card>

      {/* Primary KPI Grid */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Total Anggaran"
          value={formatIDR(totalBudget)}
          hint={`Sisa: ${formatIDR(remainingBudget)}`}
          icon={Wallet}
          accent="sage"
        />
        <StatCard
          label="Pengeluaran Aktual"
          value={formatIDR(actualExpense)}
          hint={
            totalBudget > 0
              ? `${Math.round((actualExpense / totalBudget) * 100)}% dari anggaran`
              : "Belum ada batas anggaran"
          }
          icon={Store}
          accent={remainingBudget < 0 ? "rose" : "neutral"}
        />
        <StatCard
          label="Tabungan Terkumpul"
          value={formatIDR(currentSavings)}
          hint={`${savingsPercent}% dari target ${formatIDR(savingsTarget)}`}
          icon={PiggyBank}
          accent="gold"
        />
        <StatCard
          label="Tamu & RSVP"
          value={`${attendingGuests} Hadir`}
          hint={`${totalInvited} total diundang · ${pendingGuests} menunggu respon`}
          icon={Users}
          accent="sage"
        />
      </div>

      {/* Interactive Recharts Analytics */}
      <DashboardCharts
        budgetData={topBudgetChartData}
        savingsData={savingsBreakdownData}
        remainingTarget={remainingSavingsTarget}
      />

      {/* Quick Summary Cards */}
      <div className="grid gap-5 lg:grid-cols-3">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-3">
            <CardTitle className="text-base">Tugas &amp; Deadline Terdekat</CardTitle>
            <Link
              href="/app/checklist"
              className="text-xs font-medium text-[#5C7C67] hover:underline"
            >
              Semua Tugas
            </Link>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {upcomingTasks.length === 0 ? (
              <p className="text-sm text-[#647068]">
                Semua tugas selesai atau belum ada tugas.
              </p>
            ) : (
              upcomingTasks.map((task) => (
                <div
                  key={task.id}
                  className="flex items-start justify-between gap-2 rounded-xl bg-[#FAF8F5] p-3"
                >
                  <div className="flex items-start gap-2.5 min-w-0">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#5C7C67]" />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-[#1F2421]">
                        {task.title}
                      </p>
                      <p className="text-xs text-[#647068]">
                        {task.dueDate ? formatDateID(task.dueDate) : "Tanpa tenggat"}
                      </p>
                    </div>
                  </div>
                  <Badge variant="secondary">{task.priority}</Badge>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-3">
            <CardTitle className="text-base">Agenda &amp; Pertemuan</CardTitle>
            <Link
              href="/app/calendar"
              className="text-xs font-medium text-[#5C7C67] hover:underline"
            >
              Buka Kalender
            </Link>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {upcomingEvents.length === 0 ? (
              <p className="text-sm text-[#647068]">
                Belum ada agenda mendatang.
              </p>
            ) : (
              upcomingEvents.map((ev) => (
                <div
                  key={ev.id}
                  className="flex items-start gap-2.5 rounded-xl bg-[#FAF8F5] p-3"
                >
                  <CalendarDays className="mt-0.5 h-4 w-4 shrink-0 text-[#5C7C67]" />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-[#1F2421]">
                      {ev.title}
                    </p>
                    <p className="text-xs text-[#647068]">
                      {formatDateID(ev.startAt)}
                      {ev.location ? ` · ${ev.location}` : ""}
                    </p>
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-3">
            <CardTitle className="text-base">Status Vendor &amp; Mahar</CardTitle>
            <Link
              href="/app/vendors"
              className="text-xs font-medium text-[#5C7C67] hover:underline"
            >
              Kelola
            </Link>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="rounded-xl bg-[#FAF8F5] p-3">
              <div className="flex items-center justify-between text-xs text-[#647068]">
                <span>Vendor Tercatat</span>
                <span className="font-semibold text-[#1F2421]">
                  {vendors.length} vendor
                </span>
              </div>
              <div className="mt-1.5 flex items-center justify-between text-xs text-[#647068]">
                <span>Pembayaran Lunas / DP</span>
                <span className="font-semibold text-[#476251]">
                  {paidVendorCount} termin
                </span>
              </div>
              <div className="mt-1.5 flex items-center justify-between text-xs text-[#647068]">
                <span>Tagihan Menunggu</span>
                <span className="font-semibold text-[#B08D57]">
                  {formatIDR(pendingVendorAmount)}
                </span>
              </div>
            </div>

            <div className="flex items-center justify-between rounded-xl border border-[#E8DFD3] p-3">
              <div className="flex items-center gap-2.5">
                <Gem className="h-4 w-4 text-[#B08D57]" />
                <div>
                  <p className="text-xs font-semibold text-[#1F2421]">
                    Item Mahar Tercatat
                  </p>
                  <p className="text-[11px] text-[#647068]">
                    {dowryItems.length} item ·{" "}
                    {dowryItems.filter((i) => i.purchaseStatus === "PURCHASED").length}{" "}
                    sudah dibeli
                  </p>
                </div>
              </div>
              <Link href="/app/mahar">
                <Button variant="ghost" size="sm">
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Recent Activity & Quick Actions */}
      <div className="grid gap-5 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="text-base">Aktivitas Workspace Terbaru</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {activities.length === 0 ? (
              <p className="text-sm text-[#647068]">Belum ada riwayat aktivitas.</p>
            ) : (
              activities.map((act) => (
                <div
                  key={act.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-[#EFEAE2] px-3.5 py-2.5 text-sm"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Clock className="h-4 w-4 shrink-0 text-[#5C7C67]" />
                    <div className="min-w-0">
                      <p className="truncate font-medium text-[#1F2421]">
                        {act.summary}
                      </p>
                      <p className="text-xs text-[#647068]">
                        {act.user?.name ?? "Sistem"} · {formatDateTimeID(act.createdAt)}
                      </p>
                    </div>
                  </div>
                  <Badge variant="secondary">{act.action}</Badge>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Aksi Cepat</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-2">
            <Link href="/app/checklist">
              <Button variant="outline" className="w-full justify-between">
                Tambah Tugas Checklist
                <ArrowRight className="h-4 w-4" />
              </Button>
            </Link>
            <Link href="/app/budget">
              <Button variant="outline" className="w-full justify-between">
                Catat Pengeluaran Budget
                <ArrowRight className="h-4 w-4" />
              </Button>
            </Link>
            <Link href="/app/savings">
              <Button variant="outline" className="w-full justify-between">
                Tambah Setoran Tabungan
                <ArrowRight className="h-4 w-4" />
              </Button>
            </Link>
            <Link href="/app/mahar">
              <Button variant="outline" className="w-full justify-between">
                Kelola Mahar &amp; Seserahan
                <ArrowRight className="h-4 w-4" />
              </Button>
            </Link>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
