import { subDays, subMonths, addDays } from "date-fns";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { slugify } from "@/lib/utils";
import { ensureDefaultPlansAndSettings } from "@/lib/saas-defaults";
import { ensureAll50TemplatesInDb } from "@/lib/invitations/sync-templates";
import { resolveTemplateDefinition } from "@/lib/invitations/templates-registry";

export const DEFAULT_TASK_CATEGORIES = [
  { name: "Perencanaan Awal", slug: "perencanaan-awal" },
  { name: "Diskusi Keluarga", slug: "diskusi-keluarga" },
  { name: "Konsep Pernikahan", slug: "konsep-pernikahan" },
  { name: "Anggaran & Tabungan", slug: "anggaran" },
  { name: "Venue", slug: "venue" },
  { name: "Wedding Organizer", slug: "wedding-organizer" },
  { name: "Catering", slug: "catering" },
  { name: "Dekorasi", slug: "dekorasi" },
  { name: "Fotografi", slug: "fotografi" },
  { name: "Videografi", slug: "videografi" },
  { name: "Makeup & Rias", slug: "makeup" },
  { name: "Busana Pengantin", slug: "busana" },
  { name: "Cincin Nikah", slug: "cincin-nikah" },
  { name: "Mahar / Mas Kawin", slug: "mahar" },
  { name: "Seserahan / Hantaran", slug: "seserahan" },
  { name: "Dokumen Nikah", slug: "dokumen" },
  { name: "Undangan & Tamu", slug: "undangan-tamu" },
  { name: "Prewedding", slug: "prewedding" },
  { name: "Persiapan Akad", slug: "persiapan-akad" },
  { name: "Persiapan Resepsi", slug: "persiapan-resepsi" },
  { name: "Persiapan Akhir", slug: "persiapan-akhir" },
  { name: "Hari-H & Pasca Nikah", slug: "hari-h-pasca" },
];

export const DEFAULT_BUDGET_CATEGORIES = [
  { name: "Venue", slug: "venue", weight: 0.22 },
  { name: "Catering", slug: "catering", weight: 0.28 },
  { name: "Dekorasi", slug: "dekorasi", weight: 0.1 },
  { name: "Wedding Organizer", slug: "wedding-organizer", weight: 0.05 },
  { name: "Fotografi", slug: "fotografi", weight: 0.05 },
  { name: "Videografi", slug: "videografi", weight: 0.03 },
  { name: "Makeup & Rias", slug: "makeup", weight: 0.04 },
  { name: "Busana Pengantin", slug: "busana", weight: 0.05 },
  { name: "Cincin Nikah", slug: "cincin-nikah", weight: 0.03 },
  { name: "Mahar", slug: "mahar", weight: 0.03 },
  { name: "Seserahan", slug: "seserahan", weight: 0.03 },
  { name: "Undangan", slug: "undangan", weight: 0.01 },
  { name: "Souvenir", slug: "souvenir", weight: 0.02 },
  { name: "Transportasi", slug: "transportasi", weight: 0.01 },
  { name: "Akomodasi", slug: "akomodasi", weight: 0.01 },
  { name: "Hiburan / Musik", slug: "hiburan", weight: 0.01 },
  { name: "Dokumen & Administrasi", slug: "dokumen", weight: 0.01 },
  { name: "Lain-lain", slug: "lain-lain", weight: 0.02 },
];

export const DEFAULT_HANTARAN_CATEGORIES = [
  { name: "Perlengkapan Ibadah", slug: "perlengkapan-ibadah" },
  { name: "Busana Wanita", slug: "busana-wanita" },
  { name: "Skincare", slug: "skincare" },
  { name: "Kosmetik", slug: "kosmetik" },
  { name: "Perawatan Tubuh", slug: "perawatan-tubuh" },
  { name: "Sepatu & Tas", slug: "sepatu-tas" },
  { name: "Perhiasan", slug: "perhiasan" },
  { name: "Makanan & Buah", slug: "makanan-buah" },
  { name: "Seserahan Adat", slug: "seserahan-adat" },
  { name: "Lainnya", slug: "lainnya" },
];

export const DEFAULT_MESSAGE_TEMPLATES = [
  {
    name: "Undangan Formal",
    tone: "FORMAL",
    isDefault: true,
    body: `Assalamu'alaikum Wr. Wb. / Salam Sejahtera,\n\nKepada Yth. Bapak/Ibu/Saudara/i *{{guest_name}}*,\n\nDengan memohon rahmat dan ridho Tuhan Yang Maha Esa, kami mengundang Anda untuk menghadiri acara pernikahan kami:\n\n*{{partner_1}} & {{partner_2}}*\nTanggal: {{wedding_date}}\nLokasi: {{venue}}\n\nInformasi lengkap & konfirmasi kehadiran (RSVP) dapat diakses melalui tautan undangan digital berikut:\n{{invitation_url}}\n\nMerupakan suatu kehormatan dan kebahagiaan bagi kami apabila Bapak/Ibu/Saudara/i berkenan hadir dan memberikan doa restu.\n\nTerima kasih.\n{{partner_1}} & {{partner_2}}`,
  },
  {
    name: "Undangan Kasual & Sahabat",
    tone: "CASUAL",
    isDefault: false,
    body: `Halo {{guest_name}}! ✨\n\nAkhirnya hari yang kami tunggu datang juga! Kami mau mengundang kamu untuk hadir & merayakan hari bahagia pernikahan kami:\n\n💍 *{{partner_1}} & {{partner_2}}*\n📅 {{wedding_date}}\n📍 {{venue}}\n\nCek detail acara & konfirmasi kehadiranmu di sini ya:\n{{invitation_url}}\n\nDitunggu banget kehadirannya! Doa terbaik dari kamu sangat berarti buat kami 🤍`,
  },
  {
    name: "Undangan Keluarga & VIP",
    tone: "CUSTOM",
    isDefault: false,
    body: `Dengan penuh rasa hormat kepada *{{guest_name}}*,\n\nKami sekeluarga mengundang Bapak/Ibu untuk berkenan hadir dan memberikan doa restu pada hari pernikahan putra-putri kami:\n\n*{{partner_1}} & {{partner_2}}*\nHari/Tanggal: {{wedding_date}}\nTempat: {{venue}}\n\nSilakan membuka undangan digital khusus berikut untuk jadwal akad, resepsi, dan konfirmasi kehadiran:\n{{invitation_url}}\n\nAtas perhatian dan kehadirannya, kami ucapkan terima kasih.`,
  },
];

export function getDefaultDocumentsForType(registrationType: string) {
  if (registrationType === "DUKCAPIL") {
    return [
      {
        workflowType: "DUKCAPIL",
        name: "Surat Keterangan Belum Menikah / N1-N4 Kelurahan",
        description: "Surat pengantar nikah dari RT/RW dan Kelurahan/Desa domisili masing-masing.",
        responsiblePerson: "Kedua Mempelai",
      },
      {
        workflowType: "DUKCAPIL",
        name: "Surat Pemberkatan / Perkawinan Pemuka Agama",
        description: "Surat keterangan telah dilaksanakannya perkawinan menurut agama/kepercayaan.",
        responsiblePerson: "Kedua Mempelai",
      },
      {
        workflowType: "DUKCAPIL",
        name: "Fotokopi KTP & Kartu Keluarga (Asli & Salinan)",
        description: "KTP elektronik dan KK terbaru kedua calon mempelai serta orang tua.",
        responsiblePerson: "Kedua Mempelai",
      },
      {
        workflowType: "DUKCAPIL",
        name: "Akta Kelahiran Kedua Mempelai",
        description: "Asli dan fotokopi akta kelahiran.",
        responsiblePerson: "Kedua Mempelai",
      },
      {
        workflowType: "DUKCAPIL",
        name: "Pas Foto Berdampingan (4x6) Latar Merah/Biru",
        description: "Pas foto berdampingan formal sesuai ketentuan Disdukcapil setempat (4-6 lembar).",
        responsiblePerson: "Kedua Mempelai",
      },
      {
        workflowType: "DUKCAPIL",
        name: "Formulir F-2.12 Pencatatan Perkawinan",
        description: "Formulir pelaporan pencatatan perkawinan dari Disdukcapil.",
        responsiblePerson: "Kedua Mempelai",
      },
    ];
  }

  return [
    {
      workflowType: "KUA",
      name: "Formulir N1, N2, dan N4 dari Kelurahan/Desa",
      description: "Surat pengantar nikah (N1), permohonan kehendak nikah (N2), dan persetujuan mempelai (N4).",
      responsiblePerson: "Kedua Mempelai",
    },
    {
      workflowType: "KUA",
      name: "Surat Rekomendasi / Numpang Nikah (Jika beda kecamatan)",
      description: "Wajib diurus di KUA asal jika akad nikah dilangsungkan di luar wilayah KTP.",
      responsiblePerson: "Mempelai Luar Domisili",
    },
    {
      workflowType: "KUA",
      name: "Fotokopi KTP, KK, dan Akta Kelahiran",
      description: "Dokumen identitas diri kedua calon mempelai, orang tua, dan 2 orang saksi.",
      responsiblePerson: "Kedua Mempelai",
    },
    {
      workflowType: "KUA",
      name: "Pas Foto Latar Biru (2x3 dan 4x6)",
      description: "Masing-masing 4 lembar ukuran 2x3 dan 4 lembar ukuran 4x6 dengan latar biru.",
      responsiblePerson: "Kedua Mempelai",
    },
    {
      workflowType: "KUA",
      name: "Surat Keterangan Sehat & Imunisasi TT (Puskesmas)",
      description: "Pemeriksaan kesehatan calon pengantin & sertifikat Elsimil BKKBN.",
      responsiblePerson: "Calon Pengantin Wanita",
    },
    {
      workflowType: "KUA",
      name: "Pendaftaran Nikah Online (SIMKAH KUA) & Bukti Billing",
      description: "Pendaftaran minimal H-10 kerja sebelum akad; gratis di KUA hari kerja atau PNBP Rp600.000 di luar KUA.",
      responsiblePerson: "Kedua Mempelai",
    },
  ];
}

export function generateRecommendedTasks(weddingDate: Date | null) {
  const base = weddingDate ?? addDays(new Date(), 180);
  const clamp = (d: Date) => (d.getTime() < Date.now() ? addDays(new Date(), 7) : d);

  return [
    {
      categorySlug: "perencanaan-awal",
      title: "Menentukan tanggal akad dan resepsi bersama keluarga",
      priority: "HIGH",
      dueDate: clamp(subMonths(base, 10)),
      assignedLabel: "BOTH",
    },
    {
      categorySlug: "diskusi-keluarga",
      title: "Pertemuan silaturahmi & lamaran dua keluarga besar",
      priority: "HIGH",
      dueDate: clamp(subMonths(base, 8)),
      assignedLabel: "BOTH",
    },
    {
      categorySlug: "konsep-pernikahan",
      title: "Menentukan tema, palet warna, dan konsep acara",
      priority: "MEDIUM",
      dueDate: clamp(subMonths(base, 8)),
      assignedLabel: "BOTH",
    },
    {
      categorySlug: "anggaran",
      title: "Menetapkan total anggaran dan target tabungan bulanan",
      priority: "URGENT",
      dueDate: clamp(subMonths(base, 9)),
      assignedLabel: "BOTH",
    },
    {
      categorySlug: "venue",
      title: "Survei dan booking gedung / venue pernikahan",
      priority: "URGENT",
      dueDate: clamp(subMonths(base, 7)),
      assignedLabel: "BOTH",
    },
    {
      categorySlug: "catering",
      title: "Test food & booking vendor catering utama",
      priority: "HIGH",
      dueDate: clamp(subMonths(base, 6)),
      assignedLabel: "BOTH",
    },
    {
      categorySlug: "dekorasi",
      title: "Konsultasi moodboard & booking vendor dekorasi",
      priority: "MEDIUM",
      dueDate: clamp(subMonths(base, 5)),
      assignedLabel: "PARTNER_2",
    },
    {
      categorySlug: "fotografi",
      title: "Booking tim dokumentasi foto & video hari-H",
      priority: "HIGH",
      dueDate: clamp(subMonths(base, 5)),
      assignedLabel: "PARTNER_1",
    },
    {
      categorySlug: "makeup",
      title: "Booking Makeup Artist (MUA) & jadwal trial makeup",
      priority: "HIGH",
      dueDate: clamp(subMonths(base, 5)),
      assignedLabel: "PARTNER_2",
    },
    {
      categorySlug: "busana",
      title: "Pemilihan kain & pengukuran busana akad dan resepsi",
      priority: "MEDIUM",
      dueDate: clamp(subMonths(base, 4)),
      assignedLabel: "BOTH",
    },
    {
      categorySlug: "cincin-nikah",
      title: "Pemesanan cincin kawin dan ukir nama",
      priority: "MEDIUM",
      dueDate: clamp(subMonths(base, 3)),
      assignedLabel: "PARTNER_1",
    },
    {
      categorySlug: "mahar",
      title: "Menyiapkan mahar / mas kawin dan bingkai hias",
      priority: "HIGH",
      dueDate: clamp(subMonths(base, 2)),
      assignedLabel: "PARTNER_1",
    },
    {
      categorySlug: "seserahan",
      title: "Belanja & pengemasan box seserahan / hantaran",
      priority: "MEDIUM",
      dueDate: clamp(subMonths(base, 2)),
      assignedLabel: "BOTH",
    },
    {
      categorySlug: "dokumen",
      title: "Mengurus surat pengantar N1-N4 dan pendaftaran SIMKAH KUA",
      priority: "URGENT",
      dueDate: clamp(subMonths(base, 2)),
      assignedLabel: "BOTH",
    },
    {
      categorySlug: "prewedding",
      title: "Sesi foto prewedding untuk undangan digital",
      priority: "LOW",
      dueDate: clamp(subMonths(base, 3)),
      assignedLabel: "BOTH",
    },
    {
      categorySlug: "undangan-tamu",
      title: "Finalisasi daftar tamu & sebar undangan via WhatsApp",
      priority: "HIGH",
      dueDate: clamp(subDays(base, 30)),
      assignedLabel: "BOTH",
    },
    {
      categorySlug: "persiapan-akad",
      title: "Technical meeting keluarga, penghulu, MC, dan WO",
      priority: "URGENT",
      dueDate: clamp(subDays(base, 14)),
      assignedLabel: "BOTH",
    },
    {
      categorySlug: "persiapan-akhir",
      title: "Pelunasan sisa pembayaran seluruh vendor & cek rundown",
      priority: "URGENT",
      dueDate: clamp(subDays(base, 7)),
      assignedLabel: "BOTH",
    },
  ];
}

export function generateRecommendedMilestones(weddingDate: Date | null) {
  const base = weddingDate ?? addDays(new Date(), 180);
  return [
    {
      title: "Target Booking Venue & Catering",
      eventType: "MILESTONE",
      startAt: subMonths(base, 6),
      allDay: true,
      description: "Pastikan venue dan catering sudah terkunci dengan DP.",
    },
    {
      title: "Pengurusan Berkas KUA / Dukcapil",
      eventType: "MILESTONE",
      startAt: subMonths(base, 2),
      allDay: true,
      description: "Lengkapi N1-N4, surat sehat, dan daftar nikah resmi.",
    },
    {
      title: "Fitting Final Busana Pengantin",
      eventType: "FITTING",
      startAt: subDays(base, 21),
      allDay: false,
      description: "Cek ukuran terakhir busana akad, resepsi, dan keluarga.",
    },
    {
      title: "Technical Meeting & Gladi Resik",
      eventType: "REHEARSAL",
      startAt: subDays(base, 7),
      allDay: false,
      description: "Koordinasi akhir bersama WO, keluarga inti, dan seluruh vendor.",
    },
    {
      title: "Hari Bahagia Pernikahan",
      eventType: "MILESTONE",
      startAt: base,
      allDay: true,
      description: "Pelaksanaan Akad Nikah dan Resepsi Pernikahan.",
    },
  ];
}

export interface OnboardingInput {
  partner1Name: string;
  partner2Name: string;
  partner1Phone?: string;
  partner2Phone?: string;
  partner1PhotoUrl?: string;
  partner2PhotoUrl?: string;
  weddingDate?: string;
  akadDate?: string;
  receptionDate?: string;
  venueName?: string;
  city?: string;
  concept?: string;
  theme?: string;
  customs?: string;
  registrationType: "KUA" | "DUKCAPIL" | "OTHER";
  estimatedGuests: number;
  totalBudget: number;
  currentSavings: number;
  monthlySavingsTarget: number;
  selectedTemplateCode?: string;
}

export async function logActivity(
  workspaceId: string,
  userId: string | null,
  action: string,
  entityType: string,
  entityId: string | null,
  summary: string
) {
  await prisma.activityLog.create({
    data: {
      workspaceId,
      userId,
      action,
      entityType,
      entityId,
      summary,
    },
  });
}

export async function createNotification(params: {
  workspaceId: string;
  userId?: string | null;
  type: string;
  title: string;
  message: string;
  linkUrl?: string | null;
}) {
  await prisma.notification.create({
    data: {
      workspaceId: params.workspaceId,
      userId: params.userId ?? null,
      type: params.type,
      title: params.title,
      message: params.message,
      linkUrl: params.linkUrl ?? null,
    },
  });
}

/**
 * Ensures at least one default invitation template exists in the database
 * even before `prisma db seed` is executed in fresh installations.
 */
async function ensureInvitationTemplates(
  tx: Prisma.TransactionClient,
  preferredCode?: string
) {
  if (preferredCode) {
    const resolved = resolveTemplateDefinition(preferredCode);
    if (resolved) {
      const match = await tx.invitationTemplate.findUnique({
        where: { code: resolved.code },
      });
      if (match && !match.isPremium) {
        return match;
      }
    }
  }

  const defaultFree = await tx.invitationTemplate.findUnique({
    where: { code: "elegan-grey" },
  });
  if (defaultFree) return defaultFree;

  const anyFree = await tx.invitationTemplate.findFirst({
    where: { isPremium: false },
  });
  if (anyFree) return anyFree;

  const existing = await tx.invitationTemplate.findFirst();
  if (existing) return existing;

  return tx.invitationTemplate.create({
    data: {
      code: "elegan-grey",
      name: "Elegan Grey",
      description:
        "Undangan mobile-first bernuansa taupe & marmer klasik dengan sampul sapaan personal, marquee foto prewedding, dan auto-scroll.",
      previewColor: "#E1D6C7",
      accentColor: "#928573",
      fontHeading: "Playfair Display",
      fontBody: "Playfair Display",
      isPremium: false,
    },
  });
}

export async function createWorkspaceWithDefaults(
  userId: string,
  input: OnboardingInput
) {
  await ensureAll50TemplatesInDb();

  const baseSlug = slugify(`${input.partner1Name}-${input.partner2Name}`) || "pernikahan-kami";
  const uniqueSuffix = Math.random().toString(36).slice(2, 6);
  const workspaceSlug = `${baseSlug}-${uniqueSuffix}`;
  const invitationSlug = `${baseSlug}-${uniqueSuffix}`;

  const parsedWeddingDate = input.weddingDate ? new Date(input.weddingDate) : null;
  const parsedAkadDate = input.akadDate ? new Date(input.akadDate) : parsedWeddingDate;
  const parsedReceptionDate = input.receptionDate
    ? new Date(input.receptionDate)
    : parsedWeddingDate;

  return prisma.$transaction(async (tx) => {
    const workspace = await tx.weddingWorkspace.create({
      data: {
        name: `Pernikahan ${input.partner1Name} & ${input.partner2Name}`,
        slug: workspaceSlug,
        currency: "IDR",
        timezone: "Asia/Jakarta",
      },
    });

    await tx.workspaceMember.create({
      data: {
        workspaceId: workspace.id,
        userId,
        role: "OWNER",
      },
    });

    const profile = await tx.weddingProfile.create({
      data: {
        workspaceId: workspace.id,
        partner1Name: input.partner1Name,
        partner2Name: input.partner2Name,
        partner1Phone: input.partner1Phone || null,
        partner2Phone: input.partner2Phone || null,
        partner1PhotoUrl: input.partner1PhotoUrl || null,
        partner2PhotoUrl: input.partner2PhotoUrl || null,
        weddingDate: parsedWeddingDate,
        akadDate: parsedAkadDate,
        receptionDate: parsedReceptionDate,
        venueName: input.venueName || null,
        city: input.city || null,
        concept: input.concept || null,
        theme: input.theme || null,
        customs: input.customs || null,
        registrationType: input.registrationType,
        estimatedGuests: input.estimatedGuests || 200,
      },
    });

    // Task categories & recommended tasks
    const categoryIdBySlug = new Map<string, string>();
    for (let i = 0; i < DEFAULT_TASK_CATEGORIES.length; i++) {
      const cat = DEFAULT_TASK_CATEGORIES[i]!;
      const created = await tx.taskCategory.create({
        data: {
          workspaceId: workspace.id,
          name: cat.name,
          slug: cat.slug,
          sortOrder: i,
          isDefault: true,
        },
      });
      categoryIdBySlug.set(cat.slug, created.id);
    }

    const recommendedTasks = generateRecommendedTasks(parsedWeddingDate);
    for (let i = 0; i < recommendedTasks.length; i++) {
      const t = recommendedTasks[i]!;
      await tx.task.create({
        data: {
          workspaceId: workspace.id,
          categoryId: categoryIdBySlug.get(t.categorySlug) ?? null,
          title: t.title,
          priority: t.priority,
          status: "TODO",
          dueDate: t.dueDate,
          assignedLabel: t.assignedLabel,
          sortOrder: i,
        },
      });
    }

    // Milestones
    const milestones = generateRecommendedMilestones(parsedWeddingDate);
    for (const m of milestones) {
      await tx.weddingEvent.create({
        data: {
          workspaceId: workspace.id,
          title: m.title,
          description: m.description,
          eventType: m.eventType,
          startAt: m.startAt,
          allDay: m.allDay,
          location: input.venueName || null,
          assignedTo: "BOTH",
        },
      });
    }

    // Budget & categories
    const totalBudget = Math.max(0, Math.round(input.totalBudget || 0));
    await tx.budget.create({
      data: {
        workspaceId: workspace.id,
        totalBudget,
      },
    });

    for (let i = 0; i < DEFAULT_BUDGET_CATEGORIES.length; i++) {
      const cat = DEFAULT_BUDGET_CATEGORIES[i]!;
      await tx.budgetCategory.create({
        data: {
          workspaceId: workspace.id,
          name: cat.name,
          slug: cat.slug,
          plannedAmount: Math.round(totalBudget * cat.weight),
          sortOrder: i,
          isDefault: true,
        },
      });
    }

    // Savings goal
    const currentSavings = Math.max(0, Math.round(input.currentSavings || 0));
    const monthlyTarget = Math.max(0, Math.round(input.monthlySavingsTarget || 0));
    const savingsGoal = await tx.savingsGoal.create({
      data: {
        workspaceId: workspace.id,
        targetAmount: totalBudget,
        currentAmount: currentSavings,
        monthlyTarget,
        weeklyTarget: Math.round(monthlyTarget / 4),
      },
    });

    if (currentSavings > 0) {
      await tx.savingsContribution.create({
        data: {
          workspaceId: workspace.id,
          savingsGoalId: savingsGoal.id,
          userId,
          contributor: input.partner1Name,
          amount: currentSavings,
          notes: "Saldo tabungan awal saat onboarding",
        },
      });
    }

    // Dowry & Hantaran containers
    await tx.dowry.create({ data: { workspaceId: workspace.id } });
    const hantaran = await tx.hantaran.create({ data: { workspaceId: workspace.id } });
    for (let i = 0; i < DEFAULT_HANTARAN_CATEGORIES.length; i++) {
      const hc = DEFAULT_HANTARAN_CATEGORIES[i]!;
      await tx.hantaranCategory.create({
        data: {
          workspaceId: workspace.id,
          hantaranId: hantaran.id,
          name: hc.name,
          slug: hc.slug,
          sortOrder: i,
        },
      });
    }

    // Wedding documents (KUA / Dukcapil)
    const docs = getDefaultDocumentsForType(input.registrationType);
    for (let i = 0; i < docs.length; i++) {
      const d = docs[i]!;
      await tx.weddingDocument.create({
        data: {
          workspaceId: workspace.id,
          workflowType: d.workflowType,
          name: d.name,
          description: d.description,
          responsiblePerson: d.responsiblePerson,
          deadline: parsedWeddingDate ? subMonths(parsedWeddingDate, 1) : null,
          sortOrder: i,
        },
      });
    }

    // Digital Invitation draft
    const template = await ensureInvitationTemplates(tx, input.selectedTemplateCode);
    const invitation = await tx.invitation.create({
      data: {
        workspaceId: workspace.id,
        templateId: template.id,
        slug: invitationSlug,
        isPublished: false,
        headline: "The Wedding Of",
        partner1FullName: input.partner1Name,
        partner2FullName: input.partner2Name,
        partner1PhotoUrl: input.partner1PhotoUrl || null,
        partner2PhotoUrl: input.partner2PhotoUrl || null,
        akadDate: parsedAkadDate,
        akadTime: "08:00 - 10:00 WIB",
        akadVenue: input.venueName || null,
        receptionDate: parsedReceptionDate,
        receptionTime: "11:00 - 14:00 WIB",
        receptionVenue: input.venueName || null,
      },
    });

    await tx.invitationSettings.create({
      data: {
        invitationId: invitation.id,
        primaryColor: template.accentColor,
        backgroundColor: template.previewColor,
        fontHeading: template.fontHeading,
        fontBody: template.fontBody,
      },
    });

    // WhatsApp message templates
    for (const tpl of DEFAULT_MESSAGE_TEMPLATES) {
      await tx.invitationMessageTemplate.create({
        data: {
          workspaceId: workspace.id,
          name: tpl.name,
          tone: tpl.tone,
          body: tpl.body,
          isDefault: tpl.isDefault,
        },
      });
    }

    // Default gallery albums
    await tx.galleryAlbum.createMany({
      data: [
        { workspaceId: workspace.id, name: "Prewedding", albumType: "PREWEDDING" },
        { workspaceId: workspace.id, name: "Persiapan & Fitting", albumType: "PREPARATION" },
        { workspaceId: workspace.id, name: "Hari Pernikahan", albumType: "WEDDING_DAY" },
      ],
    });

    // Welcome notification & activity
    await tx.notification.create({
      data: {
        workspaceId: workspace.id,
        userId,
        type: "SYSTEM",
        title: "Selamat datang di EverAfter!",
        message: `Workspace pernikahan ${input.partner1Name} & ${input.partner2Name} siap digunakan. Anda dapat mengundang pasangan di halaman Pengaturan.`,
        linkUrl: "/app/settings",
      },
    });

    await tx.activityLog.create({
      data: {
        workspaceId: workspace.id,
        userId,
        action: "CREATE",
        entityType: "WORKSPACE",
        entityId: workspace.id,
        summary: `Membuat workspace pernikahan ${input.partner1Name} & ${input.partner2Name}`,
      },
    });

    // SaaS default subscription (FREE or platform-configured default)
    await ensureDefaultPlansAndSettings(tx);
    const defaultPlanSetting = await tx.platformSetting.findUnique({
      where: { key: "default_plan_code" },
    });
    const desiredCode = defaultPlanSetting?.value || "FREE";
    let initialPlan = await tx.subscriptionPlan.findUnique({
      where: { code: desiredCode },
    });
    if (!initialPlan || initialPlan.priceIdr > 0) {
      initialPlan = await tx.subscriptionPlan.findUnique({
        where: { code: "FREE" },
      });
    }
    if (initialPlan) {
      const now = new Date();
      await tx.subscription.create({
        data: {
          workspaceId: workspace.id,
          planId: initialPlan.id,
          status: "ACTIVE",
          isCurrent: true,
          startedAt: now,
          expiresAt: initialPlan.durationDays
            ? addDays(now, initialPlan.durationDays)
            : null,
        },
      });
    }

    return { workspace, profile };
  });
}
