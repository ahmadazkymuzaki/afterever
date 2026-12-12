import { NextResponse } from "next/server";
import { AuthError, AuthorizationError, requireWorkspaceApi } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const RUNDOWN_TEMPLATES = [
  {
    segment: "PREPARATION",
    title: "Persiapan, Rias Pengantin & Keluarga",
    startTime: "04:30",
    endTime: "07:00",
    location: "Ruang Rias",
    responsiblePerson: "Tim MUA & Wardrobe",
  },
  {
    segment: "FAMILY",
    title: "Penyambutan Rombongan Keluarga & Penyerahan Seserahan Simbolis",
    startTime: "07:30",
    endTime: "08:00",
    location: "Area Pintu Utama",
    responsiblePerson: "MC & Perwakilan Keluarga",
  },
  {
    segment: "AKAD",
    title: "Pembukaan, Pembacaan Ayat Suci, Khutbah Nikah & Ijab Kabul",
    startTime: "08:00",
    endTime: "09:30",
    location: "Area Akad",
    responsiblePerson: "Penghulu KUA & Saksi",
  },
  {
    segment: "TRADITIONAL",
    title: "Sungkeman & Prosesi Adat Keluarga",
    startTime: "09:30",
    endTime: "10:15",
    location: "Pelaminan / Pendopo",
    responsiblePerson: "MC Adat & WO",
  },
  {
    segment: "RECEPTION",
    title: "Kirab Pengantin, Foto Keluarga & Ramah Tamah Resepsi",
    startTime: "11:00",
    endTime: "14:00",
    location: "Ballroom / Taman Resepsi",
    responsiblePerson: "Wedding Organizer & Catering",
  },
];

export async function POST() {
  try {
    const { workspace } = await requireWorkspaceApi();
    const existing = await prisma.rundownItem.findMany({
      where: { workspaceId: workspace.id },
      select: { title: true },
    });
    const titles = new Set(existing.map((e) => e.title.toLowerCase()));

    const created = [];
    for (let i = 0; i < RUNDOWN_TEMPLATES.length; i++) {
      const tpl = RUNDOWN_TEMPLATES[i]!;
      if (titles.has(tpl.title.toLowerCase())) continue;
      const item = await prisma.rundownItem.create({
        data: {
          workspaceId: workspace.id,
          ...tpl,
          sortOrder: existing.length + i,
        },
      });
      created.push(item);
    }

    return NextResponse.json({ createdCount: created.length, items: created });
  } catch (err) {
    if (err instanceof AuthError || err instanceof AuthorizationError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Gagal memuat template rundown." }, { status: 500 });
  }
}
