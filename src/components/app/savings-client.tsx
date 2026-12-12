"use client";

import { useMemo, useState } from "react";
import {
  CalendarClock,
  Edit2,
  PiggyBank,
  Plus,
  Sparkles,
  Trash2,
} from "lucide-react";
import {
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
} from "recharts";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { Select } from "@/components/ui/select";
import { StatCard } from "@/components/ui/stat-card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import { daysUntil, formatDateID, formatIDR } from "@/lib/utils";

const COLORS = ["#5C7C67", "#B08D57", "#8FB199", "#D6C5A9"];

export interface ContributionDTO {
  id: string;
  contributor: string;
  amount: number;
  contributedAt: string;
  notes: string | null;
}

export function SavingsClient({
  initialGoal,
  initialContributions,
  partner1Name,
  partner2Name,
  weddingDate,
}: {
  initialGoal: {
    targetAmount: number;
    currentAmount: number;
    monthlyTarget: number;
    weeklyTarget: number;
  };
  initialContributions: ContributionDTO[];
  partner1Name: string;
  partner2Name: string;
  weddingDate: string | null;
}) {
  const [goal, setGoal] = useState(initialGoal);
  const [contributions, setContributions] =
    useState<ContributionDTO[]>(initialContributions);

  const [targetModal, setTargetModal] = useState(false);
  const [targetInput, setTargetInput] = useState(String(goal.targetAmount));
  const [monthlyInput, setMonthlyInput] = useState(String(goal.monthlyTarget));
  const [savingTarget, setSavingTarget] = useState(false);

  const [contribModal, setContribModal] = useState(false);
  const [contributor, setContributor] = useState(partner1Name);
  const [amount, setAmount] = useState("");
  const [contributedAt, setContributedAt] = useState(
    new Date().toISOString().slice(0, 10)
  );
  const [notes, setNotes] = useState("");
  const [savingContrib, setSavingContrib] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<ContributionDTO | null>(null);
  const [deleting, setDeleting] = useState(false);

  const remaining = Math.max(0, goal.targetAmount - goal.currentAmount);
  const progressPct =
    goal.targetAmount > 0
      ? Math.min(100, Math.round((goal.currentAmount / goal.targetAmount) * 100))
      : 0;

  const recommendation = useMemo(() => {
    const days = daysUntil(weddingDate);
    if (remaining <= 0) return { monthsLeft: 0, monthly: 0, weekly: 0 };
    const safeDays = days && days > 7 ? days : 180;
    const monthsLeft = Math.max(1, Math.ceil(safeDays / 30));
    const weeksLeft = Math.max(1, Math.ceil(safeDays / 7));
    return {
      monthsLeft,
      monthly: Math.ceil(remaining / monthsLeft),
      weekly: Math.ceil(remaining / weeksLeft),
    };
  }, [remaining, weddingDate]);

  const byContributor = useMemo(() => {
    const map = new Map<string, number>();
    for (const c of contributions) {
      map.set(c.contributor, (map.get(c.contributor) ?? 0) + c.amount);
    }
    return Array.from(map.entries()).map(([name, value]) => ({ name, value }));
  }, [contributions]);

  async function handleSaveTarget(e: React.FormEvent) {
    e.preventDefault();
    setSavingTarget(true);
    try {
      const res = await fetch("/api/savings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          targetAmount: Number(targetInput) || 0,
          monthlyTarget: Number(monthlyInput) || 0,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setGoal(data.goal);
      setTargetModal(false);
      toast.success("Target tabungan diperbarui.");
    } catch {
      toast.error("Gagal memperbarui target.");
    } finally {
      setSavingTarget(false);
    }
  }

  async function handleAddContrib(e: React.FormEvent) {
    e.preventDefault();
    setSavingContrib(true);
    try {
      const res = await fetch("/api/savings/contributions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contributor,
          amount: Number(amount),
          contributedAt,
          notes: notes || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setGoal(data.goal);
      setContributions((prev) => [data.contribution, ...prev]);
      setContribModal(false);
      setAmount("");
      setNotes("");
      toast.success("Setoran tabungan berhasil dicatat!");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal mencatat setoran.");
    } finally {
      setSavingContrib(false);
    }
  }

  async function handleDeleteContrib() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/savings/contributions/${deleteTarget.id}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok) throw new Error();
      setGoal(data.goal);
      setContributions((prev) => prev.filter((c) => c.id !== deleteTarget.id));
      toast.success("Setoran dihapus.");
      setDeleteTarget(null);
    } catch {
      toast.error("Gagal menghapus setoran.");
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap justify-between gap-2">
        <Button
          variant="outline"
          size="sm"
          onClick={() => {
            setTargetInput(String(goal.targetAmount));
            setMonthlyInput(String(goal.monthlyTarget));
            setTargetModal(true);
          }}
        >
          <Edit2 className="h-4 w-4" />
          Ubah Target Tabungan
        </Button>
        <Button size="sm" onClick={() => setContribModal(true)}>
          <Plus className="h-4 w-4" />
          Catat Setoran Tabungan
        </Button>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Target Tabungan"
          value={formatIDR(goal.targetAmount)}
          hint={`${progressPct}% tercapai`}
          icon={PiggyBank}
          accent="sage"
        />
        <StatCard
          label="Terkumpul Saat Ini"
          value={formatIDR(goal.currentAmount)}
          hint={`${contributions.length} kali setoran`}
          icon={Sparkles}
          accent="gold"
        />
        <StatCard
          label="Sisa Target"
          value={formatIDR(remaining)}
          hint={remaining === 0 ? "Target tercapai!" : "Belum terkumpul"}
          icon={CalendarClock}
          accent="neutral"
        />
        <StatCard
          label="Rekomendasi / Bulan"
          value={formatIDR(recommendation.monthly)}
          hint={`Atau ${formatIDR(recommendation.weekly)} / minggu`}
          icon={CalendarClock}
          accent="sage"
        />
      </div>

      <Card className="p-5">
        <div className="flex items-center justify-between text-sm font-medium mb-2">
          <span>Progres Tabungan Berdua</span>
          <span className="text-[#476251]">{progressPct}%</span>
        </div>
        <Progress value={progressPct} />
        <p className="mt-2 text-xs text-[#647068]">
          Target bulanan Anda: <strong>{formatIDR(goal.monthlyTarget)}</strong> ·
          Target mingguan: <strong>{formatIDR(goal.weeklyTarget)}</strong>
          {weddingDate
            ? ` · Estimasi sisa waktu ${recommendation.monthsLeft} bulan menuju hari-H.`
            : ""}
        </p>
      </Card>

      <div className="grid gap-5 lg:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Kontribusi per Pasangan</CardTitle>
          </CardHeader>
          <CardContent>
            {byContributor.length === 0 ? (
              <p className="py-10 text-center text-sm text-[#647068]">
                Belum ada setoran tabungan.
              </p>
            ) : (
              <div className="h-[250px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={byContributor}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="45%"
                      innerRadius={48}
                      outerRadius={78}
                    >
                      {byContributor.map((entry, idx) => (
                        <Cell
                          key={entry.name}
                          fill={COLORS[idx % COLORS.length]}
                        />
                      ))}
                    </Pie>
                    <Tooltip formatter={(v: number) => formatIDR(v)} />
                    <Legend wrapperStyle={{ fontSize: "12px" }} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="text-base">Riwayat Setoran Tabungan</CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Tanggal</TableHead>
                  <TableHead>Penyetor</TableHead>
                  <TableHead>Catatan</TableHead>
                  <TableHead className="text-right">Nominal</TableHead>
                  <TableHead className="text-right">Aksi</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {contributions.length === 0 ? (
                  <TableRow>
                    <TableCell
                      colSpan={5}
                      className="py-8 text-center text-[#647068]"
                    >
                      Belum ada riwayat setoran.
                    </TableCell>
                  </TableRow>
                ) : (
                  contributions.map((c) => (
                    <TableRow key={c.id}>
                      <TableCell className="text-xs text-[#647068]">
                        {formatDateID(c.contributedAt)}
                      </TableCell>
                      <TableCell>
                        <Badge>{c.contributor}</Badge>
                      </TableCell>
                      <TableCell className="text-xs text-[#647068]">
                        {c.notes || "-"}
                      </TableCell>
                      <TableCell className="text-right font-semibold text-emerald-700">
                        +{formatIDR(c.amount)}
                      </TableCell>
                      <TableCell className="text-right">
                        <Button
                          size="icon"
                          variant="ghost"
                          onClick={() => setDeleteTarget(c)}
                        >
                          <Trash2 className="h-3.5 w-3.5 text-rose-600" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>

      <Dialog open={targetModal} onOpenChange={setTargetModal}>
        <DialogContent onClose={() => setTargetModal(false)}>
          <DialogHeader>
            <DialogTitle>Ubah Target Tabungan</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSaveTarget} className="space-y-4">
            <div className="space-y-1.5">
              <Label>Target Total Tabungan (IDR)</Label>
              <Input
                type="number"
                min={0}
                required
                value={targetInput}
                onChange={(e) => setTargetInput(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label>Target Setoran Bulanan (IDR)</Label>
              <Input
                type="number"
                min={0}
                required
                value={monthlyInput}
                onChange={(e) => setMonthlyInput(e.target.value)}
              />
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setTargetModal(false)}
              >
                Batal
              </Button>
              <Button type="submit" isLoading={savingTarget}>
                Simpan Target
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={contribModal} onOpenChange={setContribModal}>
        <DialogContent onClose={() => setContribModal(false)}>
          <DialogHeader>
            <DialogTitle>Catat Setoran Tabungan</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleAddContrib} className="space-y-4">
            <div className="space-y-1.5">
              <Label>Penyetor</Label>
              <Select
                value={contributor}
                onChange={(e) => setContributor(e.target.value)}
              >
                <option value={partner1Name}>{partner1Name}</option>
                <option value={partner2Name}>{partner2Name}</option>
                <option value="Tabungan Bersama">Tabungan Bersama</option>
              </Select>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Nominal (IDR) *</Label>
                <Input
                  type="number"
                  min={1}
                  required
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Tanggal Setor</Label>
                <Input
                  type="date"
                  value={contributedAt}
                  onChange={(e) => setContributedAt(e.target.value)}
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>Catatan (Opsional)</Label>
              <Textarea
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Contoh: Setoran gaji bulan ini"
              />
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setContribModal(false)}
              >
                Batal
              </Button>
              <Button type="submit" isLoading={savingContrib}>
                Simpan Setoran
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        title="Hapus Setoran?"
        description="Saldo tabungan terkumpul akan otomatis dihitung ulang."
        isLoading={deleting}
        onConfirm={handleDeleteContrib}
      />
    </div>
  );
}
