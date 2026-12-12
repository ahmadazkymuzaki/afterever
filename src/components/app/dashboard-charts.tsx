"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatIDR } from "@/lib/utils";

const PIE_COLORS = ["#5C7C67", "#B08D57", "#8FB199", "#D8C5A3", "#7E9385"];

export interface BudgetChartDatum {
  name: string;
  planned: number;
  actual: number;
}

export interface SavingsBreakdownDatum {
  name: string;
  value: number;
}

export function DashboardCharts({
  budgetData,
  savingsData,
  remainingTarget,
}: {
  budgetData: BudgetChartDatum[];
  savingsData: SavingsBreakdownDatum[];
  remainingTarget: number;
}) {
  const pieEntries = [
    ...savingsData,
    ...(remainingTarget > 0
      ? [{ name: "Sisa Target", value: remainingTarget }]
      : []),
  ];

  return (
    <div className="grid gap-5 lg:grid-cols-3">
      <Card className="lg:col-span-2">
        <CardHeader>
          <CardTitle className="text-base">
            Perbandingan Anggaran Rencana vs Aktual (Top 6 Kategori)
          </CardTitle>
        </CardHeader>
        <CardContent>
          {budgetData.length === 0 ? (
            <p className="py-12 text-center text-sm text-[#647068]">
              Belum ada data kategori anggaran.
            </p>
          ) : (
            <div className="h-[270px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={budgetData}
                  margin={{ top: 8, right: 12, left: 0, bottom: 8 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#EFEAE2" />
                  <XAxis
                    dataKey="name"
                    tick={{ fontSize: 11, fill: "#647068" }}
                    axisLine={{ stroke: "#E8DFD3" }}
                  />
                  <YAxis
                    tick={{ fontSize: 11, fill: "#647068" }}
                    tickFormatter={(v) =>
                      v >= 1_000_000 ? `${Math.round(v / 1_000_000)}jt` : `${v}`
                    }
                    axisLine={{ stroke: "#E8DFD3" }}
                  />
                  <Tooltip
                    formatter={(val: number) => formatIDR(val)}
                    contentStyle={{
                      borderRadius: "12px",
                      border: "1px solid #E8DFD3",
                      fontSize: "12px",
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: "12px" }} />
                  <Bar
                    dataKey="planned"
                    name="Rencana"
                    fill="#D8DFDA"
                    radius={[6, 6, 0, 0]}
                  />
                  <Bar
                    dataKey="actual"
                    name="Aktual"
                    fill="#5C7C67"
                    radius={[6, 6, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Kontribusi Tabungan Berdua</CardTitle>
        </CardHeader>
        <CardContent>
          {pieEntries.length === 0 ? (
            <p className="py-12 text-center text-sm text-[#647068]">
              Belum ada kontribusi tabungan tercatat.
            </p>
          ) : (
            <div className="h-[270px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={pieEntries}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="46%"
                    innerRadius={52}
                    outerRadius={82}
                    paddingAngle={2}
                  >
                    {pieEntries.map((entry, idx) => (
                      <Cell
                        key={entry.name}
                        fill={
                          entry.name === "Sisa Target"
                            ? "#EFEAE2"
                            : PIE_COLORS[idx % PIE_COLORS.length]
                        }
                      />
                    ))}
                  </Pie>
                  <Tooltip
                    formatter={(val: number) => formatIDR(val)}
                    contentStyle={{
                      borderRadius: "12px",
                      border: "1px solid #E8DFD3",
                      fontSize: "12px",
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: "12px" }} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
