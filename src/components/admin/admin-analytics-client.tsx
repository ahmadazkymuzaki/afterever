"use client";

import {
  Bar,
  BarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  Building2,
  CreditCard,
  Crown,
  DollarSign,
  TrendingUp,
  UserCheck,
  UserX,
  Users,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { StatCard } from "@/components/ui/stat-card";
import { formatDateTimeID, formatIDR } from "@/lib/utils";

interface Metrics {
  totalUsers: number;
  suspendedUsers: number;
  totalWorkspaces: number;
  activeSubscriptions: number;
  freeUsers: number;
  premiumUsers: number;
  lifetimeUsers: number;
  expiredSubscriptions: number;
  mrrIdr: number;
  totalRevenueIdr: number;
  totalTransactions: number;
}

interface RecentUser {
  id: string;
  name: string;
  email: string;
  status: string;
  createdAt: string;
}

interface RecentPayment {
  id: string;
  orderId: string;
  provider: string;
  finalAmountIdr: number;
  status: string;
  createdAt: string;
  workspace: { name: string };
  plan: { name: string };
}

export function AdminAnalyticsClient({
  metrics,
  recentRegistrations,
  recentPayments,
}: {
  metrics: Metrics;
  recentRegistrations: RecentUser[];
  recentPayments: RecentPayment[];
}) {
  const chartData = [
    { name: "Free", jumlah: metrics.freeUsers },
    { name: "Premium", jumlah: Math.max(0, metrics.premiumUsers - metrics.lifetimeUsers) },
    { name: "Lifetime", jumlah: metrics.lifetimeUsers },
    { name: "Expired", jumlah: metrics.expiredSubscriptions },
  ];

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Total Pengguna"
          value={String(metrics.totalUsers)}
          hint={`${metrics.suspendedUsers} ditangguhkan`}
          icon={Users}
        />
        <StatCard
          label="Workspace Pernikahan"
          value={String(metrics.totalWorkspaces)}
          hint={`${metrics.activeSubscriptions} langganan berbayar aktif`}
          icon={Building2}
        />
        <StatCard
          label="Monthly Recurring Revenue"
          value={formatIDR(metrics.mrrIdr)}
          hint={`Total revenue: ${formatIDR(metrics.totalRevenueIdr)}`}
          icon={TrendingUp}
        />
        <StatCard
          label="Total Transaksi"
          value={String(metrics.totalTransactions)}
          hint="Seluruh transaksi gateway"
          icon={CreditCard}
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Pengguna Free" value={String(metrics.freeUsers)} icon={UserCheck} />
        <StatCard
          label="Pengguna Premium & Lifetime"
          value={String(metrics.premiumUsers)}
          hint={`${metrics.lifetimeUsers} paket Lifetime`}
          icon={Crown}
        />
        <StatCard
          label="Langganan Berbayar Aktif"
          value={String(metrics.activeSubscriptions)}
          icon={DollarSign}
        />
        <StatCard
          label="Langganan Kedaluwarsa"
          value={String(metrics.expiredSubscriptions)}
          icon={UserX}
        />
      </div>

      <Card className="p-6">
        <h2 className="text-base font-semibold text-[#1F2421]">
          Distribusi Langganan Workspace
        </h2>
        <div className="mt-4 h-60 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData}>
              <XAxis dataKey="name" tick={{ fontSize: 12 }} />
              <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
              <Tooltip />
              <Bar dataKey="jumlah" fill="#5C7C67" radius={[8, 8, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="p-5">
          <h3 className="text-base font-semibold text-[#1F2421]">Registrasi Terbaru</h3>
          <div className="mt-4 space-y-3">
            {recentRegistrations.map((u) => (
              <div
                key={u.id}
                className="flex items-center justify-between border-b border-[#EFEAE2] pb-2.5 text-sm last:border-0"
              >
                <div>
                  <p className="font-medium text-[#1F2421]">{u.name}</p>
                  <p className="text-xs text-[#647068]">{u.email}</p>
                </div>
                <div className="text-right">
                  <Badge
                    className={
                      u.status === "ACTIVE"
                        ? "bg-[#EBF1EC] text-[#476251]"
                        : "bg-rose-50 text-rose-700"
                    }
                  >
                    {u.status}
                  </Badge>
                  <p className="mt-1 text-[11px] text-[#647068]">
                    {formatDateTimeID(u.createdAt)}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </Card>

        <Card className="p-5">
          <h3 className="text-base font-semibold text-[#1F2421]">Pembayaran Terbaru</h3>
          <div className="mt-4 space-y-3">
            {recentPayments.map((p) => (
              <div
                key={p.id}
                className="flex items-center justify-between border-b border-[#EFEAE2] pb-2.5 text-sm last:border-0"
              >
                <div>
                  <p className="font-medium text-[#1F2421]">
                    {p.workspace.name} · {p.plan.name}
                  </p>
                  <p className="font-mono text-[11px] text-[#647068]">
                    {p.orderId} · {p.provider}
                  </p>
                </div>
                <div className="text-right">
                  <p className="font-semibold text-[#1F2421]">
                    {formatIDR(p.finalAmountIdr)}
                  </p>
                  <Badge
                    className={
                      p.status === "PAID"
                        ? "bg-[#EBF1EC] text-[#476251]"
                        : p.status === "PENDING"
                          ? "bg-amber-50 text-amber-800"
                          : "bg-rose-50 text-rose-700"
                    }
                  >
                    {p.status}
                  </Badge>
                </div>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}
