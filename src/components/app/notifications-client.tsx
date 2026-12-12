"use client";

import Link from "next/link";
import { useState } from "react";
import { Bell, CheckCheck, ExternalLink, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { formatDateTimeID } from "@/lib/utils";

export interface NotificationDTO {
  id: string;
  type: string;
  title: string;
  message: string;
  linkUrl: string | null;
  isRead: boolean;
  createdAt: string;
}

export function NotificationsClient({
  initialNotifications,
  smtpConfigured,
  whatsappConfigured,
}: {
  initialNotifications: NotificationDTO[];
  smtpConfigured: boolean;
  whatsappConfigured: boolean;
}) {
  const [items, setItems] = useState<NotificationDTO[]>(initialNotifications);
  const [onlyUnread, setOnlyUnread] = useState(false);

  const visible = onlyUnread ? items.filter((i) => !i.isRead) : items;
  const unreadCount = items.filter((i) => !i.isRead).length;

  async function markAllRead() {
    const res = await fetch("/api/notifications", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ markAll: true }),
    });
    if (res.ok) {
      setItems((prev) => prev.map((n) => ({ ...n, isRead: true })));
      toast.success("Semua notifikasi ditandai terbaca.");
    }
  }

  async function markOneRead(id: string) {
    const res = await fetch("/api/notifications", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id }),
    });
    if (res.ok) {
      setItems((prev) =>
        prev.map((n) => (n.id === id ? { ...n, isRead: true } : n))
      );
    }
  }

  async function deleteOne(id: string) {
    const res = await fetch(`/api/notifications/${id}`, { method: "DELETE" });
    if (res.ok) {
      setItems((prev) => prev.filter((n) => n.id !== id));
    }
  }

  return (
    <div className="space-y-6">
      <Card className="p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <Badge variant={smtpConfigured ? "success" : "secondary"}>
            Email SMTP: {smtpConfigured ? "Aktif" : "Belum Dikonfigurasi"}
          </Badge>
          <Badge variant={whatsappConfigured ? "success" : "secondary"}>
            WhatsApp Cloud API:{" "}
            {whatsappConfigured ? "Aktif" : "Belum Dikonfigurasi (In-App Aktif)"}
          </Badge>
        </div>

        <div className="flex items-center gap-3">
          <label className="flex items-center gap-2 text-xs text-[#647068] cursor-pointer">
            <input
              type="checkbox"
              checked={onlyUnread}
              onChange={(e) => setOnlyUnread(e.target.checked)}
            />
            Belum dibaca saja ({unreadCount})
          </label>
          {unreadCount > 0 && (
            <Button size="sm" variant="outline" onClick={markAllRead}>
              <CheckCheck className="h-4 w-4" />
              Tandai Semua Terbaca
            </Button>
          )}
        </div>
      </Card>

      {visible.length === 0 ? (
        <EmptyState
          icon={Bell}
          title="Tidak Ada Notifikasi"
          description="Pengingat tugas tenggat waktu, jatuh tempo pembayaran vendor, RSVP masuk, dan milestone tabungan akan tampil di sini."
        />
      ) : (
        <div className="space-y-2.5">
          {visible.map((n) => (
            <Card
              key={n.id}
              className={`p-4 transition-colors ${
                n.isRead ? "bg-white" : "border-[#5C7C67] bg-[#EBF1EC]/30"
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <Badge variant={n.isRead ? "secondary" : "default"}>
                      {n.type}
                    </Badge>
                    <span className="text-xs text-[#647068]">
                      {formatDateTimeID(n.createdAt)}
                    </span>
                  </div>
                  <h3 className="text-sm font-semibold text-[#1F2421]">
                    {n.title}
                  </h3>
                  <p className="text-xs text-[#647068]">{n.message}</p>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  {n.linkUrl && (
                    <Link
                      href={n.linkUrl}
                      onClick={() => !n.isRead && markOneRead(n.id)}
                    >
                      <Button size="sm" variant="outline">
                        Buka
                        <ExternalLink className="h-3.5 w-3.5" />
                      </Button>
                    </Link>
                  )}
                  {!n.isRead && (
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => markOneRead(n.id)}
                    >
                      Tandai Baca
                    </Button>
                  )}
                  <Button
                    size="icon"
                    variant="ghost"
                    onClick={() => deleteOne(n.id)}
                  >
                    <Trash2 className="h-3.5 w-3.5 text-rose-600" />
                  </Button>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
