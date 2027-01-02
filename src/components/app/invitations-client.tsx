"use client";

import { useMemo, useState } from "react";
import {
  Copy,
  ExternalLink,
  MessageCircle,
  Plus,
  Send,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { CreativeStudio } from "@/components/app/creative-studio";
import {
  TemplateSelector,
  type DbTemplateItem,
} from "@/components/app/template-selector";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { FileUploadField } from "@/components/ui/file-upload";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { resolveTemplateOrDefault } from "@/lib/invitations/templates-registry";
import type { TemplateDemoMap } from "@/lib/invitations/template-demo-types";
import type {
  InvitationRenderData,
  StudioCustomization,
} from "@/lib/invitations/types";
import { formatDateID } from "@/lib/utils";
import {
  buildWhatsAppClickToChatUrl,
  renderInvitationMessage,
} from "@/lib/whatsapp";

export type TemplateDTO = DbTemplateItem;

export interface InvitationMediaDTO {
  id: string;
  mediaType: string;
  url: string;
  caption: string | null;
}

export interface InvitationDTO {
  id: string;
  templateId: string;
  slug: string;
  isPublished: boolean;
  headline: string | null;
  partner1FullName: string;
  partner1Parents: string | null;
  partner1PhotoUrl: string | null;
  partner2FullName: string;
  partner2Parents: string | null;
  partner2PhotoUrl: string | null;
  coverImageUrl: string | null;
  akadTitle: string;
  akadDate: string | null;
  akadTime: string | null;
  akadVenue: string | null;
  akadAddress: string | null;
  receptionTitle: string;
  receptionDate: string | null;
  receptionTime: string | null;
  receptionVenue: string | null;
  receptionAddress: string | null;
  googleMapsUrl: string | null;
  loveStory: string | null;
  musicUrl: string | null;
  musicTitle: string | null;
  bankName: string | null;
  bankAccountNo: string | null;
  bankAccountName: string | null;
  qrisImageUrl: string | null;
  closingMessage: string | null;
  media: InvitationMediaDTO[];
  settings: {
    primaryColor: string;
    backgroundColor: string;
    fontHeading: string;
    fontBody: string;
    showCountdown: boolean;
    showGallery: boolean;
    showLoveStory: boolean;
    showDigitalGift: boolean;
    showRsvp: boolean;
    showGuestbook: boolean;
    enableMusic: boolean;
  } | null;
}

export interface WaTemplateDTO {
  id: string;
  name: string;
  tone: string;
  body: string;
}

export interface WaGuestDTO {
  id: string;
  name: string;
  category: string;
  whatsapp: string | null;
  phone: string | null;
  invitationStatus: string;
  rsvpStatus: string;
  checkedIn: boolean;
  token: string | null;
}

export function InvitationsClient({
  initialInvitation,
  initialStudioConfig,
  templates,
  canUsePremiumTemplates,
  initialSelectTemplateCode,
  initialWaTemplates,
  initialGuests,
  cloudApiConfigured,
  appUrl,
  demoMap,
}: {
  initialInvitation: InvitationDTO;
  initialStudioConfig: StudioCustomization;
  templates: TemplateDTO[];
  canUsePremiumTemplates: boolean;
  initialSelectTemplateCode?: string | null;
  initialWaTemplates: WaTemplateDTO[];
  initialGuests: WaGuestDTO[];
  cloudApiConfigured: boolean;
  appUrl: string;
  demoMap?: TemplateDemoMap | null;
}) {
  const [inv, setInv] = useState<InvitationDTO>(initialInvitation);
  const [saving, setSaving] = useState(false);

  // Settings & Studio Customization state
  const [settings, setSettings] = useState(
    initialInvitation.settings ?? {
      primaryColor: "#5C7C67",
      backgroundColor: "#FAF8F5",
      fontHeading: "Cormorant Garamond",
      fontBody: "Plus Jakarta Sans",
      showCountdown: true,
      showGallery: true,
      showLoveStory: true,
      showDigitalGift: true,
      showRsvp: true,
      showGuestbook: true,
      enableMusic: false,
    }
  );
  const [studioConfig, setStudioConfig] = useState<StudioCustomization>(initialStudioConfig);

  const activeDbTemplate = useMemo(
    () => templates.find((t) => t.id === inv.templateId),
    [templates, inv.templateId]
  );

  const activeTemplateDef = useMemo(
    () => resolveTemplateOrDefault(activeDbTemplate?.code),
    [activeDbTemplate?.code]
  );

  // Media upload
  const [newMediaUrl, setNewMediaUrl] = useState("");
  const [newMediaCaption, setNewMediaCaption] = useState("");
  const [addingMedia, setAddingMedia] = useState(false);

  // WhatsApp Distribution state
  const [waTemplates, setWaTemplates] = useState<WaTemplateDTO[]>(initialWaTemplates);
  const [selectedTplId, setSelectedTplId] = useState(initialWaTemplates[0]?.id ?? "");
  const [customTplName, setCustomTplName] = useState("");
  const [customTplBody, setCustomTplBody] = useState("");
  const [guests, setGuests] = useState<WaGuestDTO[]>(initialGuests);
  const [waFilterCat, setWaFilterCat] = useState("ALL");
  const [onlyUnshared, setOnlyUnshared] = useState(false);
  const [selectedGuestIds, setSelectedGuestIds] = useState<string[]>([]);

  const selectedTemplate = useMemo(
    () => waTemplates.find((t) => t.id === selectedTplId) ?? waTemplates[0],
    [waTemplates, selectedTplId]
  );

  const filteredWaGuests = useMemo(() => {
    return guests.filter((g) => {
      if (waFilterCat !== "ALL" && g.category !== waFilterCat) return false;
      if (onlyUnshared && g.invitationStatus !== "NOT_SENT") return false;
      return true;
    });
  }, [guests, waFilterCat, onlyUnshared]);

  const funnelStats = useMemo(() => {
    return {
      total: guests.length,
      shared: guests.filter((g) => g.invitationStatus === "SHARED" || g.invitationStatus === "OPENED").length,
      opened: guests.filter((g) => g.invitationStatus === "OPENED").length,
      rsvp: guests.filter((g) => g.rsvpStatus !== "PENDING").length,
      checkedIn: guests.filter((g) => g.checkedIn).length,
    };
  }, [guests]);

  async function saveInvitation(
    publishOverride?: boolean,
    overrides?: {
      templateId?: string;
      settings?: typeof settings;
      studioConfig?: StudioCustomization;
      musicUrl?: string | null;
      musicTitle?: string | null;
    }
  ) {
    setSaving(true);
    try {
      const nextSettings = overrides?.settings ?? settings;
      const nextStudio = overrides?.studioConfig ?? studioConfig;
      const payload = {
        templateId: overrides?.templateId ?? inv.templateId,
        slug: inv.slug,
        isPublished:
          publishOverride !== undefined ? publishOverride : inv.isPublished,
        headline: inv.headline,
        partner1FullName: inv.partner1FullName,
        partner1Parents: inv.partner1Parents,
        partner1PhotoUrl: inv.partner1PhotoUrl,
        partner2FullName: inv.partner2FullName,
        partner2Parents: inv.partner2Parents,
        partner2PhotoUrl: inv.partner2PhotoUrl,
        coverImageUrl: inv.coverImageUrl,
        akadTitle: inv.akadTitle,
        akadDate: inv.akadDate ? inv.akadDate.slice(0, 10) : null,
        akadTime: inv.akadTime,
        akadVenue: inv.akadVenue,
        akadAddress: inv.akadAddress,
        receptionTitle: inv.receptionTitle,
        receptionDate: inv.receptionDate ? inv.receptionDate.slice(0, 10) : null,
        receptionTime: inv.receptionTime,
        receptionVenue: inv.receptionVenue,
        receptionAddress: inv.receptionAddress,
        googleMapsUrl: inv.googleMapsUrl,
        loveStory: inv.loveStory,
        musicUrl: overrides?.musicUrl !== undefined ? overrides.musicUrl : inv.musicUrl,
        musicTitle: overrides?.musicTitle !== undefined ? overrides.musicTitle : inv.musicTitle,
        bankName: inv.bankName,
        bankAccountNo: inv.bankAccountNo,
        bankAccountName: inv.bankAccountName,
        qrisImageUrl: inv.qrisImageUrl,
        closingMessage: inv.closingMessage,
        settings: nextSettings,
        studioConfig: nextStudio,
      };

      const res = await fetch("/api/invitations", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Gagal menyimpan undangan.");
      setInv(data.invitation);
      toast.success(
        publishOverride === true
          ? "Undangan digital dipublikasikan!"
          : publishOverride === false
            ? "Undangan dijadikan draft."
            : "Perubahan undangan disimpan."
      );
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal menyimpan.");
    } finally {
      setSaving(false);
    }
  }

  async function handleAddMedia() {
    if (!newMediaUrl) {
      toast.error("Unggah foto terlebih dahulu.");
      return;
    }
    setAddingMedia(true);
    try {
      const res = await fetch("/api/invitations/media", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          url: newMediaUrl,
          mediaType: "GALLERY",
          caption: newMediaCaption || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setInv((prev) => ({ ...prev, media: [...prev.media, data.media] }));
      setNewMediaUrl("");
      setNewMediaCaption("");
      toast.success("Foto ditambahkan ke galeri undangan.");
    } catch {
      toast.error("Gagal menambah foto.");
    } finally {
      setAddingMedia(false);
    }
  }

  async function handleDeleteMedia(id: string) {
    const res = await fetch(`/api/invitations/media?id=${id}`, {
      method: "DELETE",
    });
    if (res.ok) {
      setInv((prev) => ({
        ...prev,
        media: prev.media.filter((m) => m.id !== id),
      }));
      toast.success("Foto dihapus.");
    }
  }

  function buildGuestMessage(g: WaGuestDTO) {
    const tplBody =
      selectedTemplate?.body ??
      "Kepada Yth. {{guest_name}}, kami mengundang Anda pada pernikahan {{partner_1}} & {{partner_2}}: {{invitation_url}}";
    const personalUrl = g.token
      ? `${appUrl}/i/${inv.slug}?to=${g.token}`
      : `${appUrl}/i/${inv.slug}`;

    const message = renderInvitationMessage(tplBody, {
      guest_name: g.name,
      partner_1: inv.partner1FullName,
      partner_2: inv.partner2FullName,
      wedding_date: inv.akadDate ? formatDateID(inv.akadDate) : "-",
      venue: inv.akadVenue || inv.receptionVenue || "-",
      invitation_url: personalUrl,
    });
    const url = buildWhatsAppClickToChatUrl(g.whatsapp || g.phone, message);
    return { message, url, personalUrl };
  }

  async function sendViaClickToChat(g: WaGuestDTO) {
    const { message, url } = buildGuestMessage(g);
    window.open(url, "_blank", "noopener,noreferrer");

    const res = await fetch("/api/whatsapp/distribute", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        guestId: g.id,
        renderedMessage: message,
        clickToChatUrl: url,
        status: "SHARED_BY_USER",
      }),
    });
    if (res.ok) {
      setGuests((prev) =>
        prev.map((item) =>
          item.id === g.id
            ? {
                ...item,
                invitationStatus:
                  item.invitationStatus === "OPENED" ? "OPENED" : "SHARED",
              }
            : item
        )
      );
      toast.success(`WhatsApp dibuka untuk ${g.name} & dicatat sebagai Dibagikan.`);
    }
  }

  async function handleCreateCustomTemplate(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/whatsapp/templates", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: customTplName,
        tone: "CUSTOM",
        body: customTplBody,
      }),
    });
    const data = await res.json();
    if (res.ok) {
      setWaTemplates((prev) => [...prev, data.template]);
      setSelectedTplId(data.template.id);
      setCustomTplName("");
      setCustomTplBody("");
      toast.success("Template pesan baru disimpan.");
    } else {
      toast.error(data.error || "Gagal menyimpan template.");
    }
  }

  const studioRenderData = useMemo<InvitationRenderData>(
    () => ({
      slug: inv.slug,
      templateCode: activeTemplateDef.code,
      headline: inv.headline,
      partner1FullName: inv.partner1FullName,
      partner1Parents: inv.partner1Parents,
      partner1PhotoUrl: inv.partner1PhotoUrl,
      partner2FullName: inv.partner2FullName,
      partner2Parents: inv.partner2Parents,
      partner2PhotoUrl: inv.partner2PhotoUrl,
      coverImageUrl: inv.coverImageUrl,
      akadTitle: inv.akadTitle,
      akadDate: inv.akadDate,
      akadTime: inv.akadTime,
      akadVenue: inv.akadVenue,
      akadAddress: inv.akadAddress,
      receptionTitle: inv.receptionTitle,
      receptionDate: inv.receptionDate,
      receptionTime: inv.receptionTime,
      receptionVenue: inv.receptionVenue,
      receptionAddress: inv.receptionAddress,
      googleMapsUrl: inv.googleMapsUrl,
      loveStory: inv.loveStory,
      musicUrl: inv.musicUrl,
      musicTitle: inv.musicTitle,
      bankName: inv.bankName,
      bankAccountNo: inv.bankAccountNo,
      bankAccountName: inv.bankAccountName,
      qrisImageUrl: inv.qrisImageUrl,
      closingMessage: inv.closingMessage,
      media: inv.media.map((m) => ({
        id: m.id,
        url: m.url,
        caption: m.caption,
      })),
      settings,
      wishes: [
        {
          id: "preview-wish-1",
          guestName: "Contoh Ucapan Tamu",
          status: "ATTENDING",
          message:
            "Selamat menempuh hidup baru! Semoga pernikahan kalian selalu dipenuhi kebahagiaan & keberkahan.",
          submittedAt: new Date().toISOString(),
        },
      ],
    }),
    [inv, settings, activeTemplateDef.code]
  );

  const publicUrl = `${appUrl}/i/${inv.slug}`;

  return (
    <div className="space-y-6">
      {/* Publish Bar */}
      <Card className="p-4">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <Switch
              checked={inv.isPublished}
              onCheckedChange={(val) => {
                setInv((p) => ({ ...p, isPublished: val }));
                void saveInvitation(val);
              }}
            />
            <div>
              <div className="flex items-center gap-2">
                <span className="text-sm font-semibold">
                  Status Undangan Digital:
                </span>
                <Badge variant={inv.isPublished ? "success" : "warning"}>
                  {inv.isPublished ? "Terpublikasi" : "Draft (Privat)"}
                </Badge>
              </div>
              <p className="text-xs text-[#647068]">
                URL Publik:{" "}
                <code className="text-[#1F2421]">/i/{inv.slug}</code>{" "}
                &bull; Template Aktif: <strong>{activeTemplateDef.name}</strong>
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                navigator.clipboard.writeText(publicUrl);
                toast.success("Link undangan publik disalin.");
              }}
            >
              <Copy className="h-3.5 w-3.5" />
              Salin URL
            </Button>
            {inv.isPublished && (
              <a href={`/i/${inv.slug}`} target="_blank" rel="noreferrer">
                <Button variant="outline" size="sm">
                  <ExternalLink className="h-3.5 w-3.5" />
                  Buka Publik
                </Button>
              </a>
            )}
            <Button size="sm" isLoading={saving} onClick={() => saveInvitation()}>
              Simpan Perubahan
            </Button>
          </div>
        </div>
      </Card>

      <Tabs defaultValue={initialSelectTemplateCode ? "templates" : "templates"}>
        <TabsList>
          <TabsTrigger value="templates">Template ({templates.length})</TabsTrigger>
          <TabsTrigger value="studio">Creative Studio</TabsTrigger>
          <TabsTrigger value="builder">Konten &amp; Acara</TabsTrigger>
          <TabsTrigger value="gallery">
            Galeri Foto ({inv.media.length})
          </TabsTrigger>
          <TabsTrigger value="whatsapp">
            Distribusi WhatsApp ({guests.length})
          </TabsTrigger>
        </TabsList>

        {/* TAB 1: 50 TEMPLATE SELECTOR */}
        <TabsContent value="templates" className="space-y-4">
          <TemplateSelector
            dbTemplates={templates}
            currentTemplateId={inv.templateId}
            canUsePremium={canUsePremiumTemplates}
            highlightedCode={initialSelectTemplateCode}
            saving={saving}
            demoMap={demoMap}
            onConfirmSelect={async (dbTpl, applyPalette) => {
              const def = resolveTemplateOrDefault(dbTpl.code);
              const nextSettings = applyPalette
                ? {
                    ...settings,
                    primaryColor: def.palette.primary,
                    backgroundColor: def.palette.background,
                    fontHeading: def.typography.headingFont,
                    fontBody: def.typography.bodyFont,
                  }
                : settings;
              const nextStudio: StudioCustomization = applyPalette
                ? {
                    ...studioConfig,
                    secondaryColor: def.palette.secondary,
                    textColor: def.palette.text,
                    buttonColor: def.palette.buttonBg,
                    openingStyle: def.openingType,
                  }
                : studioConfig;
              const nextMusicUrl =
                applyPalette && !inv.musicUrl ? def.defaultMusicTrackId : inv.musicUrl;

              setInv((p) => ({
                ...p,
                templateId: dbTpl.id,
                musicUrl: nextMusicUrl,
              }));
              setSettings(nextSettings);
              setStudioConfig(nextStudio);

              await saveInvitation(undefined, {
                templateId: dbTpl.id,
                settings: nextSettings,
                studioConfig: nextStudio,
                musicUrl: nextMusicUrl,
              });
            }}
          />
        </TabsContent>

        {/* TAB 2: EVERAFTER CREATIVE STUDIO */}
        <TabsContent value="studio" className="space-y-4">
          <CreativeStudio
            template={activeTemplateDef}
            renderData={studioRenderData}
            settings={settings}
            studioConfig={studioConfig}
            musicUrl={inv.musicUrl}
            musicTitle={inv.musicTitle}
            identityFields={{
              partner1FullName: inv.partner1FullName,
              partner2FullName: inv.partner2FullName,
              coverImageUrl: inv.coverImageUrl,
              partner1PhotoUrl: inv.partner1PhotoUrl,
              partner2PhotoUrl: inv.partner2PhotoUrl,
            }}
            onUpdateIdentityFields={(partial) =>
              setInv((prev) => ({
                ...prev,
                ...partial,
              }))
            }
            saving={saving}
            onUpdateState={(next) => {
              setSettings(next.settings);
              setStudioConfig(next.studioConfig);
              setInv((prev) => ({
                ...prev,
                musicUrl: next.musicUrl,
                musicTitle: next.musicTitle,
              }));
            }}
            onSave={() => saveInvitation()}
          />
        </TabsContent>

        {/* TAB 3: CONTENT & EVENTS */}
        <TabsContent value="builder" className="space-y-6">
          <div className="grid gap-6 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Identitas Mempelai &amp; Cover</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label>Slug URL Kustom</Label>
                    <Input
                      value={inv.slug}
                      onChange={(e) => setInv({ ...inv, slug: e.target.value })}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Judul Pembuka</Label>
                    <Input
                      value={inv.headline ?? ""}
                      onChange={(e) => setInv({ ...inv, headline: e.target.value })}
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label>Foto Cover Utama (Publik)</Label>
                  <FileUploadField
                    module="INVITATION"
                    isPublic
                    value={inv.coverImageUrl}
                    onChange={(url) => setInv({ ...inv, coverImageUrl: url })}
                    label="Unggah Cover Undangan"
                  />
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label>Nama Lengkap Mempelai 1</Label>
                    <Input
                      value={inv.partner1FullName}
                      onChange={(e) =>
                        setInv({ ...inv, partner1FullName: e.target.value })
                      }
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Nama Lengkap Mempelai 2</Label>
                    <Input
                      value={inv.partner2FullName}
                      onChange={(e) =>
                        setInv({ ...inv, partner2FullName: e.target.value })
                      }
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Orang Tua Mempelai 1</Label>
                    <Input
                      value={inv.partner1Parents ?? ""}
                      onChange={(e) =>
                        setInv({ ...inv, partner1Parents: e.target.value })
                      }
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Orang Tua Mempelai 2</Label>
                    <Input
                      value={inv.partner2Parents ?? ""}
                      onChange={(e) =>
                        setInv({ ...inv, partner2Parents: e.target.value })
                      }
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Foto Mempelai 1 (Publik)</Label>
                    <FileUploadField
                      module="INVITATION"
                      isPublic
                      value={inv.partner1PhotoUrl}
                      onChange={(url) =>
                        setInv({ ...inv, partner1PhotoUrl: url })
                      }
                      label="Unggah Foto"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Foto Mempelai 2 (Publik)</Label>
                    <FileUploadField
                      module="INVITATION"
                      isPublic
                      value={inv.partner2PhotoUrl}
                      onChange={(url) =>
                        setInv({ ...inv, partner2PhotoUrl: url })
                      }
                      label="Unggah Foto"
                    />
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-base">Jadwal Acara &amp; Lokasi</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label>Judul Sesi 1 (Akad / Pemberkatan)</Label>
                    <Input
                      value={inv.akadTitle}
                      onChange={(e) =>
                        setInv({ ...inv, akadTitle: e.target.value })
                      }
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Tanggal Akad</Label>
                    <Input
                      type="date"
                      value={inv.akadDate ? inv.akadDate.slice(0, 10) : ""}
                      onChange={(e) =>
                        setInv({ ...inv, akadDate: e.target.value })
                      }
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Jam Akad</Label>
                    <Input
                      value={inv.akadTime ?? ""}
                      onChange={(e) =>
                        setInv({ ...inv, akadTime: e.target.value })
                      }
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Lokasi Akad</Label>
                    <Input
                      value={inv.akadVenue ?? ""}
                      onChange={(e) =>
                        setInv({ ...inv, akadVenue: e.target.value })
                      }
                    />
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-2 border-t border-[#EFEAE2] pt-3">
                  <div className="space-y-1.5">
                    <Label>Judul Sesi 2 (Resepsi)</Label>
                    <Input
                      value={inv.receptionTitle}
                      onChange={(e) =>
                        setInv({ ...inv, receptionTitle: e.target.value })
                      }
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Tanggal Resepsi</Label>
                    <Input
                      type="date"
                      value={
                        inv.receptionDate ? inv.receptionDate.slice(0, 10) : ""
                      }
                      onChange={(e) =>
                        setInv({ ...inv, receptionDate: e.target.value })
                      }
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Jam Resepsi</Label>
                    <Input
                      value={inv.receptionTime ?? ""}
                      onChange={(e) =>
                        setInv({ ...inv, receptionTime: e.target.value })
                      }
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Lokasi Resepsi</Label>
                    <Input
                      value={inv.receptionVenue ?? ""}
                      onChange={(e) =>
                        setInv({ ...inv, receptionVenue: e.target.value })
                      }
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label>Link Google Maps Lokasi</Label>
                  <Input
                    value={inv.googleMapsUrl ?? ""}
                    onChange={(e) =>
                      setInv({ ...inv, googleMapsUrl: e.target.value })
                    }
                    placeholder="https://maps.google.com/?q=..."
                  />
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-base">
                  Kisah Cinta, Musik &amp; Amplop Digital
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-1.5">
                  <Label>Cerita Cinta (Love Story)</Label>
                  <Textarea
                    rows={3}
                    value={inv.loveStory ?? ""}
                    onChange={(e) => setInv({ ...inv, loveStory: e.target.value })}
                  />
                </div>

                <div className="grid gap-3 sm:grid-cols-3">
                  <div className="space-y-1.5">
                    <Label>Nama Bank</Label>
                    <Input
                      value={inv.bankName ?? ""}
                      onChange={(e) => setInv({ ...inv, bankName: e.target.value })}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label>No. Rekening</Label>
                    <Input
                      value={inv.bankAccountNo ?? ""}
                      onChange={(e) =>
                        setInv({ ...inv, bankAccountNo: e.target.value })
                      }
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Atas Nama</Label>
                    <Input
                      value={inv.bankAccountName ?? ""}
                      onChange={(e) =>
                        setInv({ ...inv, bankAccountName: e.target.value })
                      }
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label>Gambar QRIS (Opsional, Publik)</Label>
                  <FileUploadField
                    module="INVITATION"
                    isPublic
                    value={inv.qrisImageUrl}
                    onChange={(url) => setInv({ ...inv, qrisImageUrl: url })}
                    label="Unggah Gambar QRIS"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label>Pesan Penutup Undangan</Label>
                  <Textarea
                    rows={2}
                    value={inv.closingMessage ?? ""}
                    onChange={(e) =>
                      setInv({ ...inv, closingMessage: e.target.value })
                    }
                    placeholder="Merupakan suatu kehormatan dan kebahagiaan bagi kami apabila Bapak/Ibu/Saudara/i berkenan hadir..."
                  />
                </div>

                <div className="space-y-1.5">
                  <Label>Audio Latar (MP3 Publik / URL)</Label>
                  <FileUploadField
                    module="INVITATION"
                    isPublic
                    accept="audio/mpeg,audio/mp3,audio/ogg"
                    value={inv.musicUrl}
                    onChange={(url) => setInv({ ...inv, musicUrl: url })}
                    label="Unggah Audio MP3"
                  />
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-base">Tampilan &amp; Seksi Halaman</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label>Warna Aksen Utama</Label>
                    <Input
                      type="color"
                      value={settings.primaryColor}
                      onChange={(e) =>
                        setSettings({ ...settings, primaryColor: e.target.value })
                      }
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Warna Latar</Label>
                    <Input
                      type="color"
                      value={settings.backgroundColor}
                      onChange={(e) =>
                        setSettings({
                          ...settings,
                          backgroundColor: e.target.value,
                        })
                      }
                    />
                  </div>
                </div>

                <div className="space-y-2.5 pt-2">
                  {[
                    { key: "showCountdown", label: "Tampilkan Hitung Mundur" },
                    { key: "showLoveStory", label: "Tampilkan Kisah Cinta" },
                    { key: "showGallery", label: "Tampilkan Galeri Foto" },
                    { key: "showDigitalGift", label: "Tampilkan Amplop Digital / QRIS" },
                    { key: "showRsvp", label: "Aktifkan Form RSVP" },
                    { key: "showGuestbook", label: "Tampilkan Ucapan Tamu" },
                    { key: "enableMusic", label: "Aktifkan Pemutar Musik Latar" },
                  ].map((item) => (
                    <div
                      key={item.key}
                      className="flex items-center justify-between rounded-xl bg-[#FAF8F5] px-3 py-2 text-sm"
                    >
                      <span>{item.label}</span>
                      <Switch
                        checked={
                          Boolean(
                            settings[item.key as keyof typeof settings]
                          )
                        }
                        onCheckedChange={(v) =>
                          setSettings({ ...settings, [item.key]: v })
                        }
                      />
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* TAB 2: GALLERY */}
        <TabsContent value="gallery" className="space-y-5">
          <Card className="p-5">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
              <div className="space-y-1.5">
                <Label>Pilih Foto Prewedding (Publik)</Label>
                <FileUploadField
                  module="INVITATION"
                  isPublic
                  value={newMediaUrl}
                  onChange={setNewMediaUrl}
                  label="Unggah Foto Prewedding"
                />
              </div>
              <div className="flex-1 space-y-1.5">
                <Label>Keterangan Foto (Opsional)</Label>
                <Input
                  value={newMediaCaption}
                  onChange={(e) => setNewMediaCaption(e.target.value)}
                  placeholder="Contoh: Sesi foto di Taman Kota"
                />
              </div>
              <Button isLoading={addingMedia} onClick={handleAddMedia}>
                <Plus className="h-4 w-4" />
                Tambahkan ke Undangan
              </Button>
            </div>
          </Card>

          <div className="grid gap-4 sm:grid-cols-3 lg:grid-cols-4">
            {inv.media.map((m) => (
              <Card key={m.id} className="overflow-hidden">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={m.url}
                  alt={m.caption ?? "Prewedding"}
                  className="h-44 w-full object-cover"
                />
                <div className="flex items-center justify-between p-3 text-xs">
                  <span className="truncate text-[#647068]">
                    {m.caption || "Foto Galeri"}
                  </span>
                  <Button
                    size="icon"
                    variant="ghost"
                    onClick={() => handleDeleteMedia(m.id)}
                  >
                    <Trash2 className="h-3.5 w-3.5 text-rose-600" />
                  </Button>
                </div>
              </Card>
            ))}
          </div>
        </TabsContent>

        {/* TAB 5: WHATSAPP DISTRIBUTION */}
        <TabsContent value="whatsapp" className="space-y-5">
          {/* Funnel Tracking */}
          <div className="grid gap-3 sm:grid-cols-5">
            {[
              { label: "Total Tamu", val: funnelStats.total },
              { label: "Dibagikan oleh User", val: funnelStats.shared },
              { label: "Undangan Dibuka", val: funnelStats.opened },
              { label: "RSVP Terkirim", val: funnelStats.rsvp },
              { label: "Check-in Hari-H", val: funnelStats.checkedIn },
            ].map((s) => (
              <Card key={s.label} className="p-4 text-center">
                <p className="text-[11px] text-[#647068]">{s.label}</p>
                <p className="mt-1 text-xl font-semibold text-[#1F2421]">
                  {s.val}
                </p>
              </Card>
            ))}
          </div>

          <div className="grid gap-5 lg:grid-cols-3">
            {/* Template Selector & Creator */}
            <Card className="p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold">Template Pesan WhatsApp</h3>
                <Badge variant={cloudApiConfigured ? "success" : "secondary"}>
                  Cloud API: {cloudApiConfigured ? "Siap" : "Click-to-Chat"}
                </Badge>
              </div>

              <Select
                value={selectedTplId}
                onChange={(e) => setSelectedTplId(e.target.value)}
              >
                {waTemplates.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name} ({t.tone})
                  </option>
                ))}
              </Select>

              {selectedTemplate && (
                <div className="rounded-xl bg-[#FAF8F5] p-3 text-xs whitespace-pre-wrap text-[#1F2421] border border-[#EFEAE2]">
                  {selectedTemplate.body}
                </div>
              )}

              <p className="text-[11px] text-[#647068]">
                Catatan kejujuran sistem: Pengiriman melalui WhatsApp Click-to-Chat
                mencatat status <strong>Dibagikan oleh Pengguna</strong> saat Anda
                membuka WhatsApp—bukan klaim centang biru/terbaca dari WhatsApp.
              </p>

              <form
                onSubmit={handleCreateCustomTemplate}
                className="space-y-2.5 border-t border-[#EFEAE2] pt-3"
              >
                <p className="text-xs font-semibold text-[#1F2421]">
                  Buat Template Kustom
                </p>
                <Input
                  required
                  placeholder="Nama template"
                  value={customTplName}
                  onChange={(e) => setCustomTplName(e.target.value)}
                />
                <Textarea
                  required
                  rows={4}
                  placeholder="Gunakan {{guest_name}}, {{partner_1}}, {{partner_2}}, {{wedding_date}}, {{venue}}, {{invitation_url}}"
                  value={customTplBody}
                  onChange={(e) => setCustomTplBody(e.target.value)}
                />
                <Button type="submit" size="sm" variant="outline" className="w-full">
                  Simpan Template
                </Button>
              </form>
            </Card>

            {/* Guest Distribution Queue */}
            <Card className="lg:col-span-2 p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <Select
                    value={waFilterCat}
                    onChange={(e) => setWaFilterCat(e.target.value)}
                    className="h-9 w-40 text-xs"
                  >
                    <option value="ALL">Semua Kategori</option>
                    <option value="FAMILY">Keluarga</option>
                    <option value="VIP">VIP</option>
                    <option value="FRIEND">Sahabat</option>
                    <option value="COLLEAGUE">Rekan Kerja</option>
                  </Select>
                  <label className="flex items-center gap-2 text-xs text-[#647068] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={onlyUnshared}
                      onChange={(e) => setOnlyUnshared(e.target.checked)}
                    />
                    Hanya yang belum dibagikan
                  </label>
                </div>

                {selectedGuestIds.length > 0 && (
                  <Button
                    size="sm"
                    onClick={async () => {
                      const targets = filteredWaGuests.filter((g) =>
                        selectedGuestIds.includes(g.id)
                      );
                      for (const g of targets) {
                        await sendViaClickToChat(g);
                      }
                      setSelectedGuestIds([]);
                    }}
                  >
                    <Send className="h-3.5 w-3.5" />
                    Kirim Terpilih ({selectedGuestIds.length})
                  </Button>
                )}
              </div>

              <div className="space-y-2.5 max-h-[540px] overflow-y-auto pr-1">
                {filteredWaGuests.map((g) => {
                  const { message } = buildGuestMessage(g);
                  const checked = selectedGuestIds.includes(g.id);
                  return (
                    <div
                      key={g.id}
                      className="rounded-2xl border border-[#EFEAE2] bg-[#FAF8F5] p-3.5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() =>
                              setSelectedGuestIds((prev) =>
                                prev.includes(g.id)
                                  ? prev.filter((x) => x !== g.id)
                                  : [...prev, g.id]
                              )
                            }
                          />
                          <div>
                            <p className="text-sm font-semibold text-[#1F2421]">
                              {g.name}
                            </p>
                            <p className="text-xs text-[#647068]">
                              {g.whatsapp || g.phone || "Tanpa nomor WA"} ·{" "}
                              {g.category}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-2">
                          <Badge
                            variant={
                              g.invitationStatus === "OPENED"
                                ? "success"
                                : g.invitationStatus === "SHARED"
                                  ? "default"
                                  : "secondary"
                            }
                          >
                            {g.invitationStatus}
                          </Badge>
                          <Button
                            size="sm"
                            onClick={() => sendViaClickToChat(g)}
                          >
                            <MessageCircle className="h-3.5 w-3.5" />
                            Kirim via WhatsApp
                          </Button>
                        </div>
                      </div>
                      <p className="mt-2 line-clamp-2 text-[11px] text-[#647068]">
                        {message}
                      </p>
                    </div>
                  );
                })}
              </div>
            </Card>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
