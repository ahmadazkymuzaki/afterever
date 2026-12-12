import { prisma } from "@/lib/prisma";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { formatDateTimeID } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function AdminAuditLogsPage() {
  const logs = await prisma.platformAuditLog.findMany({
    orderBy: { createdAt: "desc" },
    take: 200,
  });

  return (
    <div>
      <PageHeader
        title="Audit Log Platform"
        description="Rekam jejak operasi sensitif Super Admin, keamanan autentikasi, dan perubahan billing."
      />
      <Card className="overflow-x-auto p-4">
        {logs.length === 0 ? (
          <p className="py-8 text-center text-sm text-[#647068]">
            Belum ada catatan audit platform.
          </p>
        ) : (
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-[#EFEAE2] text-xs text-[#647068]">
                <th className="py-2.5 pr-4">Waktu</th>
                <th className="py-2.5 pr-4">Aktor</th>
                <th className="py-2.5 pr-4">Aksi</th>
                <th className="py-2.5 pr-4">Target</th>
                <th className="py-2.5 pr-4">Ringkasan</th>
                <th className="py-2.5">IP</th>
              </tr>
            </thead>
            <tbody>
              {logs.map((log) => (
                <tr key={log.id} className="border-b border-[#EFEAE2]/70">
                  <td className="py-3 pr-4 text-xs text-[#647068] whitespace-nowrap">
                    {formatDateTimeID(log.createdAt)}
                  </td>
                  <td className="py-3 pr-4 text-xs">{log.actorEmail || "-"}</td>
                  <td className="py-3 pr-4">
                    <Badge className="bg-[#F3EFEA] font-mono text-[11px] text-[#476251]">
                      {log.action}
                    </Badge>
                  </td>
                  <td className="py-3 pr-4 text-xs text-[#647068]">
                    {log.targetType}
                    {log.targetId ? ` · ${log.targetId.slice(0, 8)}` : ""}
                  </td>
                  <td className="py-3 pr-4 text-xs text-[#1F2421]">{log.summary}</td>
                  <td className="py-3 font-mono text-[11px] text-[#8B948D]">
                    {log.ipAddress || "-"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>
    </div>
  );
}
