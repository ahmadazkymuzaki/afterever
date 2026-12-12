"use client";

import { useState } from "react";
import { Save } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatIDR } from "@/lib/utils";

interface EntitlementRow {
  id: string;
  featureKey: string;
  valueType: string;
  boolValue: boolean;
  intValue: number | null;
  label: string | null;
}

export interface AdminPlanRow {
  id: string;
  code: string;
  tier: string;
  name: string;
  description: string | null;
  priceIdr: number;
  billingInterval: string;
  durationDays: number | null;
  trialDays: number;
  gracePeriodDays: number;
  isActive: boolean;
  isPopular: boolean;
  entitlements: EntitlementRow[];
}

export function AdminPlansClient({ initialPlans }: { initialPlans: AdminPlanRow[] }) {
  const [plans, setPlans] = useState(initialPlans);
  const [savingId, setSavingId] = useState<string | null>(null);

  function updatePlanField(id: string, field: keyof AdminPlanRow, value: unknown) {
    setPlans((prev) => prev.map((p) => (p.id === id ? { ...p, [field]: value } : p)));
  }

  function updateEntitlement(
    planId: string,
    featureKey: string,
    patch: Partial<EntitlementRow>
  ) {
    setPlans((prev) =>
      prev.map((p) => {
        if (p.id !== planId) return p;
        return {
          ...p,
          entitlements: p.entitlements.map((e) =>
            e.featureKey === featureKey ? { ...e, ...patch } : e
          ),
        };
      })
    );
  }

  async function savePlan(plan: AdminPlanRow) {
    setSavingId(plan.id);
    try {
      const res = await fetch(`/api/admin/plans/${plan.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: plan.name,
          description: plan.description,
          priceIdr: Number(plan.priceIdr),
          durationDays: plan.durationDays ? Number(plan.durationDays) : null,
          trialDays: Number(plan.trialDays),
          gracePeriodDays: Number(plan.gracePeriodDays),
          isActive: plan.isActive,
          isPopular: plan.isPopular,
          entitlements: plan.entitlements.map((e) => ({
            featureKey: e.featureKey,
            valueType: e.valueType,
            boolValue: e.boolValue,
            intValue: e.intValue,
            label: e.label,
          })),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Gagal menyimpan paket.");
      setPlans((prev) => prev.map((p) => (p.id === plan.id ? data.plan : p)));
      toast.success(`Paket ${plan.name} disimpan.`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal menyimpan paket.");
    } finally {
      setSavingId(null);
    }
  }

  return (
    <div className="space-y-6">
      {plans.map((plan) => (
        <Card key={plan.id} className="p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EFEAE2] pb-4">
            <div>
              <div className="flex items-center gap-2">
                <h2 className="font-display text-2xl font-semibold text-[#1F2421]">
                  {plan.name}
                </h2>
                <Badge className="bg-[#F3EFEA] text-[#476251]">{plan.code}</Badge>
                <Badge
                  className={
                    plan.isActive
                      ? "bg-[#EBF1EC] text-[#476251]"
                      : "bg-stone-100 text-stone-600"
                  }
                >
                  {plan.isActive ? "Aktif" : "Nonaktif"}
                </Badge>
              </div>
              <p className="mt-0.5 text-xs text-[#647068]">
                Harga tampil: {formatIDR(plan.priceIdr)} · Interval: {plan.billingInterval}
              </p>
            </div>
            <Button
              size="sm"
              isLoading={savingId === plan.id}
              onClick={() => savePlan(plan)}
            >
              <Save className="h-4 w-4" />
              Simpan Paket
            </Button>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <Label>Nama Paket</Label>
              <Input
                value={plan.name}
                onChange={(e) => updatePlanField(plan.id, "name", e.target.value)}
              />
            </div>
            <div>
              <Label>Harga (IDR)</Label>
              <Input
                type="number"
                min={0}
                value={plan.priceIdr}
                onChange={(e) => updatePlanField(plan.id, "priceIdr", Number(e.target.value))}
              />
            </div>
            <div>
              <Label>Trial (Hari)</Label>
              <Input
                type="number"
                min={0}
                value={plan.trialDays}
                onChange={(e) =>
                  updatePlanField(plan.id, "trialDays", Number(e.target.value))
                }
              />
            </div>
            <div>
              <Label>Masa Tenggang (Hari)</Label>
              <Input
                type="number"
                min={0}
                value={plan.gracePeriodDays}
                onChange={(e) =>
                  updatePlanField(plan.id, "gracePeriodDays", Number(e.target.value))
                }
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-6 text-sm">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={plan.isActive}
                onChange={(e) => updatePlanField(plan.id, "isActive", e.target.checked)}
              />
              <span>Tampilkan ke Publik / Aktif</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={plan.isPopular}
                onChange={(e) => updatePlanField(plan.id, "isPopular", e.target.checked)}
              />
              <span>Tandai Sebagai Paket Populer</span>
            </label>
          </div>

          <div className="border-t border-[#EFEAE2] pt-4">
            <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-[#647068]">
              Hak Akses &amp; Batas Kuota (-1 = Tanpa Batas)
            </p>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {plan.entitlements.map((ent) => (
                <div
                  key={ent.id}
                  className="rounded-xl border border-[#EFEAE2] bg-[#FAF8F5] p-3 text-xs"
                >
                  <p className="font-semibold text-[#1F2421]">
                    {ent.label || ent.featureKey}
                  </p>
                  <p className="font-mono text-[10px] text-[#8B948D]">{ent.featureKey}</p>
                  {ent.valueType === "LIMIT" ? (
                    <Input
                      type="number"
                      className="mt-2 h-8 text-xs"
                      value={ent.intValue ?? 0}
                      onChange={(e) =>
                        updateEntitlement(plan.id, ent.featureKey, {
                          intValue: Number(e.target.value),
                        })
                      }
                    />
                  ) : (
                    <label className="mt-2 flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={ent.boolValue}
                        onChange={(e) =>
                          updateEntitlement(plan.id, ent.featureKey, {
                            boolValue: e.target.checked,
                          })
                        }
                      />
                      <span>{ent.boolValue ? "Diizinkan" : "Terkunci"}</span>
                    </label>
                  )}
                </div>
              ))}
            </div>
          </div>
        </Card>
      ))}
    </div>
  );
}
