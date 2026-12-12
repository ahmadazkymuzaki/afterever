"use client";

import { useMemo, useState } from "react";
import { jsPDF } from "jspdf";
import { buildSafeCsv } from "@/lib/csv";
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  Edit2,
  FileText,
  Plus,
  Search,
  Trash2,
  TrendingDown,
  TrendingUp,
  Wallet,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { formatDateID, formatIDR } from "@/lib/utils";

export interface BudgetCategoryDTO {
  id: string;
  name: string;
  slug: string;
  plannedAmount: number;
}

export interface TransactionDTO {
  id: string;
  budgetCategoryId: string | null;
  budgetCategory: { id: string; name: string } | null;
  type: string;
  paymentType: string;
  paymentStatus: string;
  title: string;
  amount: number;
  transactionDate: string;
  dueDate: string | null;
  sourceModule: string | null;
  notes: string | null;
}

export function BudgetClient({
  initialTotalBudget,
  initialNotes,
  initialCategories,
  initialTransactions,
  coupleLabel,
}: {
  initialTotalBudget: number;
  initialNotes: string;
  initialCategories: BudgetCategoryDTO[];
  initialTransactions: TransactionDTO[];
  coupleLabel: string;
}) {
  const [totalBudget, setTotalBudget] = useState(initialTotalBudget);
  const [budgetNotes, setBudgetNotes] = useState(initialNotes);
  const [categories, setCategories] = useState<BudgetCategoryDTO[]>(initialCategories);
  const [transactions, setTransactions] = useState<TransactionDTO[]>(initialTransactions);

  // Filters
  const [search, setSearch] = useState("");
  const [filterType, setFilterType] = useState("ALL");
  const [filterCat, setFilterCat] = useState("ALL");
  const [filterStatus, setFilterStatus] = useState("ALL");

  // Edit Total Budget modal
  const [budgetModal, setBudgetModal] = useState(false);
  const [budgetInput, setBudgetInput] = useState(String(initialTotalBudget));
  const [budgetNotesInput, setBudgetNotesInput] = useState(initialNotes);
  const [savingBudget, setSavingBudget] = useState(false);

  // Add Category modal
  const [catModal, setCatModal] = useState(false);
  const [editingCat, setEditingCat] = useState<BudgetCategoryDTO | null>(null);
  const [catName, setCatName] = useState("");
  const [catPlanned, setCatPlanned] = useState("");
  const [savingCat, setSavingCat] = useState(false);

  // Transaction modal
  const [txModal, setTxModal] = useState(false);
  const [editingTx, setEditingTx] = useState<TransactionDTO | null>(null);
  const [txTitle, setTxTitle] = useState("");
  const [txCatId, setTxCatId] = useState("");
  const [txType, setTxType] = useState<"EXPENSE" | "INCOME">("EXPENSE");
  const [txPayType, setTxPayType] = useState<"FULL" | "DP" | "INSTALLMENT" | "REFUND">("FULL");
  const [txStatus, setTxStatus] = useState<"PAID" | "PENDING" | "OVERDUE">("PAID");
  const [txAmount, setTxAmount] = useState("");
  const [txDate, setTxDate] = useState(new Date().toISOString().slice(0, 10));
  const [txDueDate, setTxDueDate] = useState("");
  const [txNotes, setTxNotes] = useState("");
  const [savingTx, setSavingTx] = useState(false);

  const [deleteTx, setDeleteTx] = useState<TransactionDTO | null>(null);
  const [deletingTx, setDeletingTx] = useState(false);

  const stats = useMemo(() => {
    const totalPlanned = categories.reduce((s, c) => s + c.plannedAmount, 0);
    const totalExpense = transactions
      .filter((t) => t.type === "EXPENSE")
      .reduce((s, t) => s + t.amount, 0);
    const totalIncome = transactions
      .filter((t) => t.type === "INCOME")
      .reduce((s, t) => s + t.amount, 0);
    const outstanding = transactions
      .filter((t) => t.type === "EXPENSE" && t.paymentStatus !== "PAID")
      .reduce((s, t) => s + t.amount, 0);
    const effectiveLimit = totalBudget + totalIncome;
    const remaining = effectiveLimit - totalExpense;
    const utilization =
      totalBudget > 0 ? Math.round((totalExpense / totalBudget) * 100) : 0;

    return {
      totalPlanned,
      totalExpense,
      totalIncome,
      outstanding,
      remaining,
      utilization,
    };
  }, [categories, transactions, totalBudget]);

  const actualByCategory = useMemo(() => {
    const map = new Map<string, number>();
    for (const tx of transactions) {
      if (tx.type !== "EXPENSE" || !tx.budgetCategoryId) continue;
      map.set(tx.budgetCategoryId, (map.get(tx.budgetCategoryId) ?? 0) + tx.amount);
    }
    return map;
  }, [transactions]);

  const overBudgetCategories = useMemo(
    () =>
      categories.filter((c) => {
        const actual = actualByCategory.get(c.id) ?? 0;
        return c.plannedAmount > 0 && actual > c.plannedAmount;
      }),
    [categories, actualByCategory]
  );

  const chartData = useMemo(
    () =>
      categories
        .filter((c) => c.plannedAmount > 0 || (actualByCategory.get(c.id) ?? 0) > 0)
        .slice(0, 10)
        .map((c) => ({
          name: c.name.length > 13 ? `${c.name.slice(0, 12)}…` : c.name,
          Rencana: c.plannedAmount,
          Aktual: actualByCategory.get(c.id) ?? 0,
        })),
    [categories, actualByCategory]
  );

  const filteredTx = useMemo(() => {
    const q = search.trim().toLowerCase();
    return transactions.filter((t) => {
      if (q && !t.title.toLowerCase().includes(q)) return false;
      if (filterType !== "ALL" && t.type !== filterType) return false;
      if (filterCat !== "ALL" && t.budgetCategoryId !== filterCat) return false;
      if (filterStatus !== "ALL" && t.paymentStatus !== filterStatus) return false;
      return true;
    });
  }, [transactions, search, filterType, filterCat, filterStatus]);

  async function saveTotalBudget(e: React.FormEvent) {
    e.preventDefault();
    setSavingBudget(true);
    try {
      const res = await fetch("/api/budget", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          totalBudget: Number(budgetInput) || 0,
          notes: budgetNotesInput,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setTotalBudget(data.budget.totalBudget);
      setBudgetNotes(data.budget.notes ?? "");
      setBudgetModal(false);
      toast.success("Total anggaran diperbarui.");
    } catch {
      toast.error("Gagal menyimpan anggaran.");
    } finally {
      setSavingBudget(false);
    }
  }

  function openNewCat() {
    setEditingCat(null);
    setCatName("");
    setCatPlanned("0");
    setCatModal(true);
  }

  function openEditCat(cat: BudgetCategoryDTO) {
    setEditingCat(cat);
    setCatName(cat.name);
    setCatPlanned(String(cat.plannedAmount));
    setCatModal(true);
  }

  async function saveCategory(e: React.FormEvent) {
    e.preventDefault();
    setSavingCat(true);
    try {
      const res = await fetch(
        editingCat
          ? `/api/budget/categories/${editingCat.id}`
          : "/api/budget/categories",
        {
          method: editingCat ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: catName,
            plannedAmount: Number(catPlanned) || 0,
          }),
        }
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      if (editingCat) {
        setCategories((prev) =>
          prev.map((c) => (c.id === editingCat.id ? data.category : c))
        );
        toast.success("Kategori anggaran diperbarui.");
      } else {
        setCategories((prev) => [...prev, data.category]);
        toast.success("Kategori anggaran ditambahkan.");
      }
      setCatModal(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal menyimpan kategori.");
    } finally {
      setSavingCat(false);
    }
  }

  function openNewTx() {
    setEditingTx(null);
    setTxTitle("");
    setTxCatId(categories[0]?.id ?? "");
    setTxType("EXPENSE");
    setTxPayType("FULL");
    setTxStatus("PAID");
    setTxAmount("");
    setTxDate(new Date().toISOString().slice(0, 10));
    setTxDueDate("");
    setTxNotes("");
    setTxModal(true);
  }

  function openEditTx(tx: TransactionDTO) {
    setEditingTx(tx);
    setTxTitle(tx.title);
    setTxCatId(tx.budgetCategoryId ?? "");
    setTxType(tx.type as "EXPENSE" | "INCOME");
    setTxPayType(tx.paymentType as typeof txPayType);
    setTxStatus(tx.paymentStatus as typeof txStatus);
    setTxAmount(String(tx.amount));
    setTxDate(tx.transactionDate.slice(0, 10));
    setTxDueDate(tx.dueDate ? tx.dueDate.slice(0, 10) : "");
    setTxNotes(tx.notes ?? "");
    setTxModal(true);
  }

  async function saveTransaction(e: React.FormEvent) {
    e.preventDefault();
    setSavingTx(true);
    try {
      const res = await fetch(
        editingTx ? `/api/transactions/${editingTx.id}` : "/api/transactions",
        {
          method: editingTx ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            title: txTitle,
            budgetCategoryId: txCatId || null,
            type: txType,
            paymentType: txPayType,
            paymentStatus: txStatus,
            amount: Number(txAmount),
            transactionDate: txDate,
            dueDate: txDueDate || null,
            notes: txNotes || null,
          }),
        }
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      if (editingTx) {
        setTransactions((prev) =>
          prev.map((t) => (t.id === editingTx.id ? data.transaction : t))
        );
        toast.success("Transaksi diperbarui.");
      } else {
        setTransactions((prev) => [data.transaction, ...prev]);
        toast.success("Transaksi dicatat.");
      }
      setTxModal(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal menyimpan transaksi.");
    } finally {
      setSavingTx(false);
    }
  }

  async function markTxPaid(tx: TransactionDTO) {
    const res = await fetch(`/api/transactions/${tx.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ paymentStatus: "PAID" }),
    });
    if (res.ok) {
      const data = await res.json();
      setTransactions((prev) =>
        prev.map((t) => (t.id === tx.id ? data.transaction : t))
      );
      toast.success("Transaksi ditandai lunas.");
    }
  }

  async function handleDeleteTx() {
    if (!deleteTx) return;
    setDeletingTx(true);
    try {
      const res = await fetch(`/api/transactions/${deleteTx.id}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error();
      setTransactions((prev) => prev.filter((t) => t.id !== deleteTx.id));
      toast.success("Transaksi dihapus.");
      setDeleteTx(null);
    } catch {
      toast.error("Gagal menghapus transaksi.");
    } finally {
      setDeletingTx(false);
    }
  }

  function exportCsv() {
    const header = ["Tanggal", "Judul", "Tipe", "Kategori", "Skema", "Status", "Nominal (IDR)"];
    const rows = transactions.map((t) => [
      t.transactionDate.slice(0, 10),
      t.title,
      t.type,
      t.budgetCategory?.name ?? "-",
      t.paymentType,
      t.paymentStatus,
      t.amount,
    ]);
    const csv = buildSafeCsv(header, rows);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `everafter-budget-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  function exportPdf() {
    const doc = new jsPDF();
    doc.setFontSize(16);
    doc.text(`Laporan Anggaran Pernikahan — ${coupleLabel}`, 14, 18);
    doc.setFontSize(10);
    doc.text(`Total Anggaran: ${formatIDR(totalBudget)}`, 14, 28);
    doc.text(`Pengeluaran Aktual: ${formatIDR(stats.totalExpense)}`, 14, 34);
    doc.text(`Sisa Saldo: ${formatIDR(stats.remaining)}`, 14, 40);

    let y = 52;
    doc.setFontSize(11);
    doc.text("Ringkasan Kategori:", 14, y);
    y += 7;
    doc.setFontSize(9);
    for (const c of categories) {
      const actual = actualByCategory.get(c.id) ?? 0;
      if (c.plannedAmount === 0 && actual === 0) continue;
      doc.text(
        `${c.name}: Rencana ${formatIDR(c.plannedAmount)} | Aktual ${formatIDR(actual)}`,
        14,
        y
      );
      y += 6;
      if (y > 275) {
        doc.addPage();
        y = 20;
      }
    }
    doc.save(`laporan-budget-${new Date().toISOString().slice(0, 10)}.pdf`);
  }

  return (
    <div className="space-y-6">
      {/* Over-budget alert */}
      {(stats.remaining < 0 || overBudgetCategories.length > 0) && (
        <div className="flex items-start gap-3 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-900">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-rose-600" />
          <div>
            <p className="font-semibold">Peringatan Over-Budget</p>
            {stats.remaining < 0 && (
              <p className="mt-0.5 text-xs">
                Total pengeluaran Anda melebihi anggaran sebesar{" "}
                <strong>{formatIDR(Math.abs(stats.remaining))}</strong>.
              </p>
            )}
            {overBudgetCategories.length > 0 && (
              <p className="mt-0.5 text-xs">
                Kategori melebihi rencana:{" "}
                {overBudgetCategories.map((c) => c.name).join(", ")}.
              </p>
            )}
          </div>
        </div>
      )}

      {/* Action bar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              setBudgetInput(String(totalBudget));
              setBudgetNotesInput(budgetNotes);
              setBudgetModal(true);
            }}
          >
            <Edit2 className="h-4 w-4" />
            Atur Total Budget
          </Button>
          <Button variant="outline" size="sm" onClick={exportCsv}>
            <Download className="h-4 w-4" />
            Ekspor CSV
          </Button>
          <Button variant="outline" size="sm" onClick={exportPdf}>
            <FileText className="h-4 w-4" />
            Ekspor PDF
          </Button>
        </div>
        <Button size="sm" onClick={openNewTx}>
          <Plus className="h-4 w-4" />
          Catat Transaksi
        </Button>
      </div>

      {/* KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Total Anggaran"
          value={formatIDR(totalBudget)}
          hint={`Alokasi kategori: ${formatIDR(stats.totalPlanned)}`}
          icon={Wallet}
          accent="sage"
        />
        <StatCard
          label="Pengeluaran Aktual"
          value={formatIDR(stats.totalExpense)}
          hint={`${stats.utilization}% dari total anggaran`}
          icon={TrendingDown}
          accent={stats.remaining < 0 ? "rose" : "neutral"}
        />
        <StatCard
          label="Pemasukan / Tambahan"
          value={formatIDR(stats.totalIncome)}
          hint={`Tagihan pending: ${formatIDR(stats.outstanding)}`}
          icon={TrendingUp}
          accent="gold"
        />
        <StatCard
          label="Sisa Saldo Budget"
          value={formatIDR(stats.remaining)}
          hint={stats.remaining >= 0 ? "Anggaran masih aman" : "Melebihi batas!"}
          icon={CheckCircle2}
          accent={stats.remaining >= 0 ? "sage" : "rose"}
        />
      </div>

      {/* Chart */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">
            Rencana vs Aktual per Kategori (IDR)
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="h-[280px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#EFEAE2" />
                <XAxis dataKey="name" tick={{ fontSize: 11, fill: "#647068" }} />
                <YAxis
                  tick={{ fontSize: 11, fill: "#647068" }}
                  tickFormatter={(v) =>
                    v >= 1_000_000 ? `${Math.round(v / 1_000_000)}jt` : `${v}`
                  }
                />
                <Tooltip formatter={(v: number) => formatIDR(v)} />
                <Legend wrapperStyle={{ fontSize: "12px" }} />
                <Bar dataKey="Rencana" fill="#D8DFDA" radius={[6, 6, 0, 0]} />
                <Bar dataKey="Aktual" fill="#5C7C67" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>

      {/* Tabs */}
      <Tabs defaultValue="categories">
        <TabsList>
          <TabsTrigger value="categories">
            Kategori Anggaran ({categories.length})
          </TabsTrigger>
          <TabsTrigger value="transactions">
            Riwayat Transaksi ({transactions.length})
          </TabsTrigger>
        </TabsList>

        <TabsContent value="categories" className="space-y-4">
          <div className="flex justify-end">
            <Button variant="outline" size="sm" onClick={openNewCat}>
              <Plus className="h-4 w-4" />
              Tambah Kategori Anggaran
            </Button>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {categories.map((cat) => {
              const actual = actualByCategory.get(cat.id) ?? 0;
              const pct =
                cat.plannedAmount > 0
                  ? Math.round((actual / cat.plannedAmount) * 100)
                  : actual > 0
                    ? 100
                    : 0;
              const over = cat.plannedAmount > 0 && actual > cat.plannedAmount;

              return (
                <Card key={cat.id} className="p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h4 className="text-sm font-semibold text-[#1F2421]">
                        {cat.name}
                      </h4>
                      <p className="mt-0.5 text-xs text-[#647068]">
                        Rencana: {formatIDR(cat.plannedAmount)}
                      </p>
                    </div>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => openEditCat(cat)}
                    >
                      <Edit2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                  <Progress
                    value={pct}
                    className="mt-3"
                    indicatorClassName={over ? "bg-rose-600" : undefined}
                  />
                  <div className="mt-2 flex items-center justify-between text-xs">
                    <span className="font-medium text-[#1F2421]">
                      Aktual: {formatIDR(actual)}
                    </span>
                    <Badge variant={over ? "danger" : "secondary"}>{pct}%</Badge>
                  </div>
                </Card>
              );
            })}
          </div>
        </TabsContent>

        <TabsContent value="transactions" className="space-y-4">
          <Card className="p-4">
            <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#647068]" />
                <Input
                  placeholder="Cari transaksi..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="pl-9"
                />
              </div>
              <Select
                value={filterType}
                onChange={(e) => setFilterType(e.target.value)}
              >
                <option value="ALL">Semua Tipe</option>
                <option value="EXPENSE">Pengeluaran</option>
                <option value="INCOME">Pemasukan</option>
              </Select>
              <Select
                value={filterCat}
                onChange={(e) => setFilterCat(e.target.value)}
              >
                <option value="ALL">Semua Kategori</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </Select>
              <Select
                value={filterStatus}
                onChange={(e) => setFilterStatus(e.target.value)}
              >
                <option value="ALL">Semua Status</option>
                <option value="PAID">Lunas</option>
                <option value="PENDING">Pending</option>
                <option value="OVERDUE">Terlambat</option>
              </Select>
            </div>
          </Card>

          <Card>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Tanggal</TableHead>
                  <TableHead>Keterangan</TableHead>
                  <TableHead>Kategori</TableHead>
                  <TableHead>Skema</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Nominal</TableHead>
                  <TableHead className="text-right">Aksi</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredTx.length === 0 ? (
                  <TableRow>
                    <TableCell
                      colSpan={7}
                      className="py-8 text-center text-[#647068]"
                    >
                      Belum ada transaksi sesuai filter.
                    </TableCell>
                  </TableRow>
                ) : (
                  filteredTx.map((tx) => (
                    <TableRow key={tx.id}>
                      <TableCell className="whitespace-nowrap text-xs text-[#647068]">
                        {formatDateID(tx.transactionDate, "d MMM yyyy")}
                      </TableCell>
                      <TableCell>
                        <p className="font-medium text-[#1F2421]">{tx.title}</p>
                        {tx.sourceModule && tx.sourceModule !== "MANUAL" && (
                          <span className="text-[11px] text-[#5C7C67]">
                            Sinkron dari modul {tx.sourceModule}
                          </span>
                        )}
                      </TableCell>
                      <TableCell className="text-xs">
                        {tx.budgetCategory?.name ?? "-"}
                      </TableCell>
                      <TableCell>
                        <Badge variant="secondary">{tx.paymentType}</Badge>
                      </TableCell>
                      <TableCell>
                        <Badge
                          variant={
                            tx.paymentStatus === "PAID"
                              ? "success"
                              : tx.paymentStatus === "OVERDUE"
                                ? "danger"
                                : "warning"
                          }
                        >
                          {tx.paymentStatus}
                        </Badge>
                      </TableCell>
                      <TableCell
                        className={`text-right font-semibold whitespace-nowrap ${
                          tx.type === "INCOME" ? "text-emerald-700" : "text-[#1F2421]"
                        }`}
                      >
                        {tx.type === "INCOME" ? "+" : "-"}
                        {formatIDR(tx.amount)}
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex justify-end gap-1">
                          {tx.paymentStatus !== "PAID" && (
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => markTxPaid(tx)}
                            >
                              Lunas
                            </Button>
                          )}
                          <Button
                            size="icon"
                            variant="ghost"
                            onClick={() => openEditTx(tx)}
                          >
                            <Edit2 className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            size="icon"
                            variant="ghost"
                            onClick={() => setDeleteTx(tx)}
                          >
                            <Trash2 className="h-3.5 w-3.5 text-rose-600" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Edit Total Budget Modal */}
      <Dialog open={budgetModal} onOpenChange={setBudgetModal}>
        <DialogContent onClose={() => setBudgetModal(false)}>
          <DialogHeader>
            <DialogTitle>Atur Total Anggaran Pernikahan</DialogTitle>
          </DialogHeader>
          <form onSubmit={saveTotalBudget} className="space-y-4">
            <div className="space-y-1.5">
              <Label>Total Anggaran (IDR)</Label>
              <Input
                type="number"
                min={0}
                required
                value={budgetInput}
                onChange={(e) => setBudgetInput(e.target.value)}
              />
              <p className="text-xs text-[#5C7C67]">
                {formatIDR(Number(budgetInput) || 0)}
              </p>
            </div>
            <div className="space-y-1.5">
              <Label>Catatan Anggaran</Label>
              <Textarea
                value={budgetNotesInput}
                onChange={(e) => setBudgetNotesInput(e.target.value)}
              />
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setBudgetModal(false)}
              >
                Batal
              </Button>
              <Button type="submit" isLoading={savingBudget}>
                Simpan
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Category Modal */}
      <Dialog open={catModal} onOpenChange={setCatModal}>
        <DialogContent onClose={() => setCatModal(false)}>
          <DialogHeader>
            <DialogTitle>
              {editingCat ? "Edit Kategori Anggaran" : "Tambah Kategori Anggaran"}
            </DialogTitle>
          </DialogHeader>
          <form onSubmit={saveCategory} className="space-y-4">
            <div className="space-y-1.5">
              <Label>Nama Kategori *</Label>
              <Input
                required
                value={catName}
                onChange={(e) => setCatName(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label>Alokasi Rencana (IDR)</Label>
              <Input
                type="number"
                min={0}
                required
                value={catPlanned}
                onChange={(e) => setCatPlanned(e.target.value)}
              />
              <p className="text-xs text-[#5C7C67]">
                {formatIDR(Number(catPlanned) || 0)}
              </p>
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setCatModal(false)}
              >
                Batal
              </Button>
              <Button type="submit" isLoading={savingCat}>
                Simpan
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Transaction Modal */}
      <Dialog open={txModal} onOpenChange={setTxModal}>
        <DialogContent onClose={() => setTxModal(false)}>
          <DialogHeader>
            <DialogTitle>
              {editingTx ? "Edit Transaksi" : "Catat Transaksi Keuangan"}
            </DialogTitle>
          </DialogHeader>
          <form onSubmit={saveTransaction} className="space-y-4">
            <div className="space-y-1.5">
              <Label>Judul / Keterangan *</Label>
              <Input
                required
                value={txTitle}
                onChange={(e) => setTxTitle(e.target.value)}
                placeholder="Contoh: DP Catering 30%"
              />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Tipe</Label>
                <Select
                  value={txType}
                  onChange={(e) =>
                    setTxType(e.target.value as "EXPENSE" | "INCOME")
                  }
                >
                  <option value="EXPENSE">Pengeluaran</option>
                  <option value="INCOME">Pemasukan / Tambahan Dana</option>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Kategori</Label>
                <Select
                  value={txCatId}
                  onChange={(e) => setTxCatId(e.target.value)}
                >
                  <option value="">Umum / Tanpa Kategori</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Nominal (IDR) *</Label>
                <Input
                  type="number"
                  min={1}
                  required
                  value={txAmount}
                  onChange={(e) => setTxAmount(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Tanggal Transaksi</Label>
                <Input
                  type="date"
                  value={txDate}
                  onChange={(e) => setTxDate(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Jenis Pembayaran</Label>
                <Select
                  value={txPayType}
                  onChange={(e) =>
                    setTxPayType(e.target.value as typeof txPayType)
                  }
                >
                  <option value="FULL">Lunas (Full)</option>
                  <option value="DP">Uang Muka (DP)</option>
                  <option value="INSTALLMENT">Cicilan / Termin</option>
                  <option value="REFUND">Refund</option>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Status Pembayaran</Label>
                <Select
                  value={txStatus}
                  onChange={(e) => setTxStatus(e.target.value as typeof txStatus)}
                >
                  <option value="PAID">Sudah Dibayar (Lunas)</option>
                  <option value="PENDING">Menunggu Pembayaran</option>
                  <option value="OVERDUE">Terlambat</option>
                </Select>
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>Jatuh Tempo (Jika Pending)</Label>
              <Input
                type="date"
                value={txDueDate}
                onChange={(e) => setTxDueDate(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label>Catatan</Label>
              <Textarea
                value={txNotes}
                onChange={(e) => setTxNotes(e.target.value)}
              />
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setTxModal(false)}
              >
                Batal
              </Button>
              <Button type="submit" isLoading={savingTx}>
                Simpan Transaksi
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleteTx)}
        onOpenChange={(open) => !open && setDeleteTx(null)}
        title="Hapus Transaksi?"
        description={`Transaksi "${deleteTx?.title ?? ""}" akan dihapus dari buku anggaran.`}
        isLoading={deletingTx}
        onConfirm={handleDeleteTx}
      />
    </div>
  );
}
