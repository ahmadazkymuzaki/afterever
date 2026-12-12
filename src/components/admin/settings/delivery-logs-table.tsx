"use client";

import { RefreshCw } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { ClientDeliveryLog } from "./types";

function statusClass(status: string): string {
  switch (status) {
    case "SENT":
    case "CONNECTED":
      return "bg-[#EBF1EC] text-[#476251] border-[#C8D9CC]";
    case "FAILED":
    case "DISCONNECTED":
      return "bg-rose-50 text-rose-700 border-rose-200";
    default:
      return "bg-amber-50 text-amber-800 border-amber-200";
  }
}

export function DeliveryLogsTable({
  title,
  logs,
  loading,
  onRefresh,
}: {
  title: string;
  logs: ClientDeliveryLog[];
  loading: boolean;
  onRefresh: () => void;
}) {
  return (
    <div className="rounded-2xl border border-[#EFEAE2] bg-white p-5">
      <div className="mb-3 flex items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold text-[#1F2421]">{title}</h3>
          <p className="text-xs text-[#647068]">
            Seluruh log kesalahan sudah disanitasi tanpa kredensial rahasia.
          </p>
        </div>
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={onRefresh}
          isLoading={loading}
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Muat Ulang Log
        </Button>
      </div>

      {logs.length === 0 ? (
        <div className="rounded-xl border border-dashed border-[#DED8CE] bg-[#FAF8F5] py-6 text-center text-xs text-[#647068]">
          Belum ada riwayat pengiriman atau uji koneksi tercatat.
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[#EFEAE2] text-[11px] uppercase tracking-wider text-[#8B948D]">
                <th className="py-2 pr-3">Waktu</th>
                <th className="py-2 pr-3">Event</th>
                <th className="py-2 pr-3">Tujuan</th>
                <th className="py-2 pr-3">Status</th>
                <th className="py-2">Detail / Log Tersanitasi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F5F1EB]">
              {logs.map((log) => (
                <tr key={log.id} className="align-top">
                  <td className="py-2.5 pr-3 whitespace-nowrap text-[#647068]">
                    {new Date(log.createdAt).toLocaleString("id-ID")}
                  </td>
                  <td className="py-2.5 pr-3 font-medium text-[#1F2421]">
                    <div>{log.eventType}</div>
                    <div className="text-[10px] text-[#8B948D]">{log.provider}</div>
                  </td>
                  <td className="py-2.5 pr-3 font-mono text-[11px] text-[#1F2421]">
                    {log.recipient}
                  </td>
                  <td className="py-2.5 pr-3">
                    <Badge className={statusClass(log.status)}>{log.status}</Badge>
                  </td>
                  <td className="py-2.5 text-[#647068]">
                    {log.errorMessage ? (
                      <span className="text-rose-700">{log.errorMessage}</span>
                    ) : (
                      <span>
                        {log.subject || "Berhasil"}
                        {log.providerMessageId ? ` · ID: ${log.providerMessageId}` : ""}
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
