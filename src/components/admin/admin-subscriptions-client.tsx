"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { formatDateID } from "@/lib/utils";

export interface AdminSubscriptionRow {
  id: string;
  workspaceName: string;
  ownerEmail: string | null;
  planId: string;
  planName: string;
  planCode: string;
  status: string;
  startedAt: string;
  expiresAt: string | null;
}

export interface SimplePlan {
  id: string;
  code: string;
  name: string;
}

export function AdminSubscriptionsClient({
  initialSubscriptions,
  plans,
}: {
  initialSubscriptions: AdminSubscriptionRow[];
  plans: SimplePlan[];
}) {
  const [rows, setRows] = useState(initialSubscriptions);
  const [editing, setEditing] = useState<AdminSubscriptionRow | null>(null);
  const [planId, setPlanId] = useState("");
  const [status, setStatus] = useState("ACTIVE");
  const [extendDays, setExtendDays] = useState("");
  const [saving, setSaving] = useState(false);

  function openEdit(row: AdminSubscriptionRow) {
    setEditing(row);
    setPlanId(row.planId);
    setStatus(row.status);
    setExtendDays("");
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!editing) return;
    setSaving(true);
    try {
      const payload: Record<string, unknown> = { planId, status };
      if (extendDays && Number(extendDays) > 0) {
        payload.extendDays = Number(extendDays);
      }
      const res = await fetch(`/api/admin/subscriptions/${editing.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Gagal memperbarui langganan.");

      setRows((prev) =>
        prev.map((r) =>
          r.id === editing.id
            ? {
                ...r,
                planId: data.subscription.planId,
                planName: data.subscription.plan.name,
                planCode: data.subscription.plan.code,
                status: data.subscription.status,
                expiresAt: data.subscription.expiresAt,
              }
            : r
        )
      );
      setEditing(null);
      toast.success("Langganan berhasil diperbarui.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal menyimpan.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-4">
      <Card className="overflow-x-auto p-4">
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="border-b border-[#EFEAE2] text-xs text-[#647068]">
              <th className="py-2.5 pr-4">Workspace</th>
              <th className="py-2.5 pr-4">Paket</th>
              <th className="py-2.5 pr-4">Status</th>
              <th className="py-2.5 pr-4">Mulai</th>
              <th className="py-2.5 pr-4">Berakhir</th>
              <th className="py-2.5">Kelola</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id} className="border-b border-[#EFEAE2]/70">
                <td className="py-3 pr-4">
                  <p className="font-medium text-[#1F2421]">{r.workspaceName}</p>
                  <p className="text-xs text-[#647068]">{r.ownerEmail || "-"}</p>
                </td>
                <td className="py-3 pr-4 font-medium text-[#476251]">
                  {r.planName} ({r.planCode})
                </td>
                <td className="py-3 pr-4">
                  <Badge className="bg-[#EBF1EC] text-[#476251]">{r.status}</Badge>
                </td>
                <td className="py-3 pr-4 text-xs text-[#647068]">
                  {formatDateID(r.startedAt)}
                </td>
                <td className="py-3 pr-4 text-xs text-[#647068]">
                  {r.expiresAt ? formatDateID(r.expiresAt) : "Lifetime / Tanpa Batas"}
                </td>
                <td className="py-3">
                  <Button variant="outline" size="sm" onClick={() => openEdit(r)}>
                    Ubah
                  </Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>

      {editing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <Card className="w-full max-w-md p-6">
            <h3 className="font-display text-xl font-semibold text-[#1F2421]">
              Ubah Langganan: {editing.workspaceName}
            </h3>
            <form onSubmit={handleSave} className="mt-4 space-y-4">
              <div>
                <label className="mb-1 block text-xs font-medium text-[#647068]">
                  Paket Langganan
                </label>
                <Select value={planId} onChange={(e) => setPlanId(e.target.value)}>
                  {plans.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({p.code})
                    </option>
                  ))}
                </Select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[#647068]">
                  Status Langganan
                </label>
                <Select value={status} onChange={(e) => setStatus(e.target.value)}>
                  <option value="ACTIVE">ACTIVE</option>
                  <option value="TRIAL">TRIAL</option>
                  <option value="PAST_DUE">PAST_DUE</option>
                  <option value="EXPIRED">EXPIRED</option>
                  <option value="CANCELLED">CANCELLED</option>
                </Select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[#647068]">
                  Perpanjang Tambahan (Hari, Opsional)
                </label>
                <Input
                  type="number"
                  min={1}
                  placeholder="Contoh: 30"
                  value={extendDays}
                  onChange={(e) => setExtendDays(e.target.value)}
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <Button type="button" variant="outline" onClick={() => setEditing(null)}>
                  Batal
                </Button>
                <Button type="submit" isLoading={saving}>
                  Simpan Perubahan
                </Button>
              </div>
            </form>
          </Card>
        </div>
      )}
    </div>
  );
}
