import "dotenv/config";
import { addDays, addMonths, subDays } from "date-fns";
import bcrypt from "bcryptjs";
import crypto from "crypto";
import { prisma, ensureSqlitePragmas } from "../src/lib/prisma";
import {
  DEFAULT_BUDGET_CATEGORIES,
  DEFAULT_HANTARAN_CATEGORIES,
  DEFAULT_MESSAGE_TEMPLATES,
  DEFAULT_TASK_CATEGORIES,
  getDefaultDocumentsForType,
} from "../src/lib/workspace-defaults";
import { ensureDefaultPlansAndSettings } from "../src/lib/saas-defaults";
import { ensureAll50TemplatesInDb } from "../src/lib/invitations/sync-templates";

async function seedTemplates() {
  // Keep legacy codes for backwards compatibility on existing workspaces
  const legacyTemplates = [
    {
      code: "classic-ivory",
      name: "Classic Ivory",
      description:
        "Tampilan klasik bernuansa gading hangat dengan bingkai minimalis dan tipografi abadi.",
      previewColor: "#FAF8F5",
      accentColor: "#8C7A6B",
      fontHeading: "Cormorant Garamond",
      fontBody: "Plus Jakarta Sans",
      isPremium: false,
    },
    {
      code: "sage-botanical",
      name: "Sage Botanical",
      description:
        "Desain elegan minimalis dengan aksen hijau sage dan kesan natural yang menenangkan.",
      previewColor: "#F5F7F4",
      accentColor: "#5C7C67",
      fontHeading: "Cormorant Garamond",
      fontBody: "Plus Jakarta Sans",
      isPremium: false,
    },
    {
      code: "modern-editorial",
      name: "Modern Editorial",
      description:
        "Layout kontemporer ala majalah pernikahan dengan kontras bersih dan fokus foto prewedding.",
      previewColor: "#FFFFFF",
      accentColor: "#1F2421",
      fontHeading: "Cormorant Garamond",
      fontBody: "Plus Jakarta Sans",
      isPremium: true,
    },
  ];

  for (const tpl of legacyTemplates) {
    await prisma.invitationTemplate.upsert({
      where: { code: tpl.code },
      update: tpl,
      create: tpl,
    });
  }

  // Seed & sync all 50 templates across 10 categories
  await ensureAll50TemplatesInDb(prisma, true);
}

async function seedDemoCouple() {
  const passwordHash = await bcrypt.hash("Password123!", 12);

  const ahmad = await prisma.user.upsert({
    where: { email: "ahmad@everafter.id" },
    update: { name: "Ahmad Fauzi" },
    create: {
      email: "ahmad@everafter.id",
      name: "Ahmad Fauzi",
      passwordHash,
      emailVerifiedAt: new Date(),
      profile: {
        create: {
          phone: "081234567890",
          bio: "Calon mempelai pria",
        },
      },
    },
  });

  const nadia = await prisma.user.upsert({
    where: { email: "nadia@everafter.id" },
    update: { name: "Nadia Putri" },
    create: {
      email: "nadia@everafter.id",
      name: "Nadia Putri",
      passwordHash,
      emailVerifiedAt: new Date(),
      profile: {
        create: {
          phone: "081298765432",
          bio: "Calon mempelai wanita",
        },
      },
    },
  });

  const existingWorkspace = await prisma.weddingWorkspace.findUnique({
    where: { slug: "ahmad-nadia" },
  });

  if (existingWorkspace) {
    return;
  }

  const weddingDate = addMonths(new Date(), 4);
  const totalBudget = 180_000_000;

  const sageTemplate = await prisma.invitationTemplate.findUniqueOrThrow({
    where: { code: "sage-botanical" },
  });

  const workspace = await prisma.weddingWorkspace.create({
    data: {
      name: "Pernikahan Ahmad & Nadia",
      slug: "ahmad-nadia",
      currency: "IDR",
      timezone: "Asia/Jakarta",
      members: {
        create: [
          { userId: ahmad.id, role: "OWNER" },
          { userId: nadia.id, role: "PARTNER" },
        ],
      },
      weddingProfile: {
        create: {
          partner1Name: "Ahmad Fauzi",
          partner2Name: "Nadia Putri",
          partner1Phone: "081234567890",
          partner2Phone: "081298765432",
          weddingDate,
          akadDate: weddingDate,
          receptionDate: weddingDate,
          venueName: "Pendopo Kemang & Taman Asri",
          venueAddress: "Jl. Kemang Timur No. 48, Jakarta Selatan",
          city: "Jakarta Selatan",
          concept: "Intimate Garden & Akad Khidmat",
          theme: "Sage Ivory Minimalist",
          customs: "Adat Jawa Modern",
          registrationType: "KUA",
          estimatedGuests: 300,
          thankYouTemplate:
            "Terima kasih sebesar-besarnya atas doa restu dan kehadiran Bapak/Ibu/Sahabat di hari bahagia kami, Ahmad & Nadia.",
        },
      },
    },
  });

  // Task Categories & Sample Tasks
  const taskCategoryMap = new Map<string, string>();
  for (let i = 0; i < DEFAULT_TASK_CATEGORIES.length; i++) {
    const cat = DEFAULT_TASK_CATEGORIES[i]!;
    const created = await prisma.taskCategory.create({
      data: {
        workspaceId: workspace.id,
        name: cat.name,
        slug: cat.slug,
        sortOrder: i,
        isDefault: true,
      },
    });
    taskCategoryMap.set(cat.slug, created.id);
  }

  const sampleTasks = [
    {
      categorySlug: "perencanaan-awal",
      title: "Penetapan tanggal akad & resepsi bersama keluarga besar",
      status: "DONE",
      priority: "HIGH",
      dueDate: subDays(new Date(), 30),
      assignedToId: ahmad.id,
      assignedLabel: "BOTH",
    },
    {
      categorySlug: "venue",
      title: "Pelunasan DP Venue Pendopo Kemang",
      status: "DONE",
      priority: "URGENT",
      dueDate: subDays(new Date(), 15),
      assignedToId: ahmad.id,
      assignedLabel: "PARTNER_1",
    },
    {
      categorySlug: "catering",
      title: "Test food menu prasmanan & gubukan 300 pax",
      status: "IN_PROGRESS",
      priority: "HIGH",
      dueDate: addDays(new Date(), 10),
      assignedToId: nadia.id,
      assignedLabel: "BOTH",
    },
    {
      categorySlug: "mahar",
      title: "Pembelian logam mulia 15 gram & bingkai mahar akrilik",
      status: "IN_PROGRESS",
      priority: "HIGH",
      dueDate: addDays(new Date(), 20),
      assignedToId: ahmad.id,
      assignedLabel: "PARTNER_1",
    },
    {
      categorySlug: "seserahan",
      title: "Kurasi box seserahan kosmetik, skincare, dan mukena",
      status: "TODO",
      priority: "MEDIUM",
      dueDate: addDays(new Date(), 28),
      assignedToId: nadia.id,
      assignedLabel: "PARTNER_2",
    },
    {
      categorySlug: "dokumen",
      title: "Pengurusan surat N1-N4 Kelurahan & daftar SIMKAH KUA",
      status: "TODO",
      priority: "URGENT",
      dueDate: addDays(new Date(), 40),
      assignedToId: ahmad.id,
      assignedLabel: "BOTH",
    },
  ];

  for (let i = 0; i < sampleTasks.length; i++) {
    const t = sampleTasks[i]!;
    await prisma.task.create({
      data: {
        workspaceId: workspace.id,
        categoryId: taskCategoryMap.get(t.categorySlug) ?? null,
        title: t.title,
        status: t.status,
        priority: t.priority,
        dueDate: t.dueDate,
        assignedToId: t.assignedToId,
        assignedLabel: t.assignedLabel,
        completedAt: t.status === "DONE" ? subDays(new Date(), 10) : null,
        sortOrder: i,
      },
    });
  }

  // Events
  await prisma.weddingEvent.createMany({
    data: [
      {
        workspaceId: workspace.id,
        title: "Test Food Catering Nusantara",
        eventType: "VENDOR_MEETING",
        startAt: addDays(new Date(), 7),
        location: "Dapur Nusantara Catering, Jakarta",
        assignedTo: "BOTH",
      },
      {
        workspaceId: workspace.id,
        title: "Fitting Kebaya & Beskap Pertama",
        eventType: "FITTING",
        startAt: addDays(new Date(), 18),
        location: "Rumah Jahit Sekar, Kebayoran",
        assignedTo: "BOTH",
      },
      {
        workspaceId: workspace.id,
        title: "Pembayaran Termin 2 Dekorasi",
        eventType: "PAYMENT_DEADLINE",
        startAt: addDays(new Date(), 25),
        allDay: true,
        assignedTo: "PARTNER_1",
      },
      {
        workspaceId: workspace.id,
        title: "Hari Bahagia Ahmad & Nadia",
        eventType: "MILESTONE",
        startAt: weddingDate,
        allDay: true,
        location: "Pendopo Kemang & Taman Asri",
        assignedTo: "BOTH",
      },
    ],
  });

  // Budget & Categories
  await prisma.budget.create({
    data: {
      workspaceId: workspace.id,
      totalBudget,
      notes: "Anggaran gabungan tabungan berdua + kontribusi keluarga.",
    },
  });

  const budgetCatMap = new Map<string, string>();
  for (let i = 0; i < DEFAULT_BUDGET_CATEGORIES.length; i++) {
    const cat = DEFAULT_BUDGET_CATEGORIES[i]!;
    const created = await prisma.budgetCategory.create({
      data: {
        workspaceId: workspace.id,
        name: cat.name,
        slug: cat.slug,
        plannedAmount: Math.round(totalBudget * cat.weight),
        sortOrder: i,
        isDefault: true,
      },
    });
    budgetCatMap.set(cat.slug, created.id);
  }

  // Vendors & Payments
  const venueVendor = await prisma.vendor.create({
    data: {
      workspaceId: workspace.id,
      name: "Pendopo Kemang & Taman Asri",
      category: "VENUE",
      contactPerson: "Ibu Ratna",
      phone: "081122334455",
      whatsapp: "081122334455",
      address: "Jl. Kemang Timur No. 48, Jakarta Selatan",
      packageDescription: "Paket Akad + Resepsi 8 Jam (Pendopo + Taman)",
      estimatedPrice: 40_000_000,
      negotiatedPrice: 38_000_000,
      bookingDate: subDays(new Date(), 20),
      bookingStatus: "BOOKED",
    },
  });

  const cateringVendor = await prisma.vendor.create({
    data: {
      workspaceId: workspace.id,
      name: "Dapur Nusantara Catering",
      category: "CATERING",
      contactPerson: "Mas Bima",
      phone: "081344556677",
      whatsapp: "081344556677",
      packageDescription: "600 porsi prasmanan + 4 gubukan + dekorasi buffet",
      estimatedPrice: 55_000_000,
      negotiatedPrice: 52_000_000,
      bookingDate: subDays(new Date(), 12),
      bookingStatus: "BOOKED",
    },
  });

  const venueDp = await prisma.vendorPayment.create({
    data: {
      workspaceId: workspace.id,
      vendorId: venueVendor.id,
      title: "DP Booking Venue Pendopo Kemang",
      paymentType: "DP",
      amount: 15_000_000,
      paidAt: subDays(new Date(), 18),
      status: "PAID",
      syncToBudget: true,
    },
  });

  await prisma.vendorPayment.create({
    data: {
      workspaceId: workspace.id,
      vendorId: venueVendor.id,
      title: "Pelunasan Venue Pendopo Kemang",
      paymentType: "FINAL",
      amount: 23_000_000,
      dueDate: addDays(new Date(), 45),
      status: "PENDING",
      syncToBudget: true,
    },
  });

  const cateringDp = await prisma.vendorPayment.create({
    data: {
      workspaceId: workspace.id,
      vendorId: cateringVendor.id,
      title: "DP Catering Dapur Nusantara",
      paymentType: "DP",
      amount: 15_000_000,
      paidAt: subDays(new Date(), 10),
      status: "PAID",
      syncToBudget: true,
    },
  });

  // Transactions synced cleanly (sourceModule + sourceItemId)
  await prisma.transaction.createMany({
    data: [
      {
        workspaceId: workspace.id,
        budgetCategoryId: budgetCatMap.get("venue") ?? null,
        type: "EXPENSE",
        paymentType: "DP",
        paymentStatus: "PAID",
        title: "DP Booking Venue Pendopo Kemang",
        amount: 15_000_000,
        transactionDate: subDays(new Date(), 18),
        vendorId: venueVendor.id,
        sourceModule: "VENDOR",
        sourceItemId: venueDp.id,
      },
      {
        workspaceId: workspace.id,
        budgetCategoryId: budgetCatMap.get("catering") ?? null,
        type: "EXPENSE",
        paymentType: "DP",
        paymentStatus: "PAID",
        title: "DP Catering Dapur Nusantara",
        amount: 15_000_000,
        transactionDate: subDays(new Date(), 10),
        vendorId: cateringVendor.id,
        sourceModule: "VENDOR",
        sourceItemId: cateringDp.id,
      },
    ],
  });

  // Savings Goal & Contributions
  const savingsGoal = await prisma.savingsGoal.create({
    data: {
      workspaceId: workspace.id,
      targetAmount: totalBudget,
      currentAmount: 95_000_000,
      monthlyTarget: 15_000_000,
      weeklyTarget: 3_750_000,
    },
  });

  await prisma.savingsContribution.createMany({
    data: [
      {
        workspaceId: workspace.id,
        savingsGoalId: savingsGoal.id,
        userId: ahmad.id,
        contributor: "Ahmad Fauzi",
        amount: 55_000_000,
        contributedAt: subDays(new Date(), 45),
        notes: "Tabungan awal rekening bersama",
      },
      {
        workspaceId: workspace.id,
        savingsGoalId: savingsGoal.id,
        userId: nadia.id,
        contributor: "Nadia Putri",
        amount: 40_000_000,
        contributedAt: subDays(new Date(), 25),
        notes: "Setoran tabungan pernikahan bulan ini",
      },
    ],
  });

  // Mahar
  const dowry = await prisma.dowry.create({
    data: {
      workspaceId: workspace.id,
      notes: "Mahar dibayar tunai saat akad nikah.",
    },
  });

  await prisma.dowryItem.createMany({
    data: [
      {
        workspaceId: workspace.id,
        dowryId: dowry.id,
        name: "Logam Mulia Antam 15 Gram",
        category: "GOLD",
        goldWeightGrams: 15,
        estimatedPrice: 22_500_000,
        actualPrice: 0,
        purchaseStatus: "PLANNED",
        preparationStatus: "IN_PROGRESS",
      },
      {
        workspaceId: workspace.id,
        dowryId: dowry.id,
        name: "Seperangkat Alat Sholat & Al-Qur'an",
        category: "PRAYER",
        estimatedPrice: 1_500_000,
        actualPrice: 1_450_000,
        purchaseDate: subDays(new Date(), 5),
        purchaseStatus: "PURCHASED",
        preparationStatus: "READY",
      },
    ],
  });

  // Seserahan
  const hantaran = await prisma.hantaran.create({
    data: {
      workspaceId: workspace.id,
      notes: "Total 9 box akrilik sage & emas.",
    },
  });

  const hantaranCatMap = new Map<string, string>();
  for (let i = 0; i < DEFAULT_HANTARAN_CATEGORIES.length; i++) {
    const hc = DEFAULT_HANTARAN_CATEGORIES[i]!;
    const created = await prisma.hantaranCategory.create({
      data: {
        workspaceId: workspace.id,
        hantaranId: hantaran.id,
        name: hc.name,
        slug: hc.slug,
        sortOrder: i,
      },
    });
    hantaranCatMap.set(hc.slug, created.id);
  }

  await prisma.hantaranItem.createMany({
    data: [
      {
        workspaceId: workspace.id,
        hantaranId: hantaran.id,
        categoryId: hantaranCatMap.get("perlengkapan-ibadah") ?? null,
        name: "Mukena Silk Premium & Sajadah Travel",
        quantity: 1,
        unit: "set",
        estimatedPrice: 1_200_000,
        actualPrice: 1_150_000,
        purchaseStatus: "PURCHASED",
        packagingStatus: "PACKAGED",
      },
      {
        workspaceId: workspace.id,
        hantaranId: hantaran.id,
        categoryId: hantaranCatMap.get("skincare") ?? null,
        name: "Paket Skincare Lengkap",
        quantity: 1,
        unit: "paket",
        estimatedPrice: 1_800_000,
        actualPrice: 0,
        purchaseStatus: "PLANNED",
        packagingStatus: "UNPACKAGED",
      },
    ],
  });

  // Guests, Invitations & Tokens
  const familyGroup = await prisma.guestGroup.create({
    data: {
      workspaceId: workspace.id,
      name: "Keluarga Inti & Besar",
      side: "SHARED",
    },
  });

  const friendGroup = await prisma.guestGroup.create({
    data: {
      workspaceId: workspace.id,
      name: "Sahabat Kampus & Kerja",
      side: "SHARED",
    },
  });

  const seedGuests = [
    {
      name: "Bapak Hendra Wijaya & Keluarga",
      groupId: familyGroup.id,
      category: "VIP",
      whatsapp: "081211112222",
      invitedCount: 4,
      rsvpStatus: "ATTENDING",
      attendingCount: 4,
      invitationStatus: "OPENED",
    },
    {
      name: "Raka Pratama",
      groupId: friendGroup.id,
      category: "FRIEND",
      whatsapp: "081322223333",
      invitedCount: 2,
      rsvpStatus: "ATTENDING",
      attendingCount: 2,
      invitationStatus: "SHARED",
    },
    {
      name: "Siti Rahmawati",
      groupId: friendGroup.id,
      category: "COLLEAGUE",
      whatsapp: "081533334444",
      invitedCount: 1,
      rsvpStatus: "PENDING",
      attendingCount: 0,
      invitationStatus: "NOT_SENT",
    },
  ];

  const createdGuestIds: string[] = [];
  for (const g of seedGuests) {
    const guest = await prisma.guest.create({
      data: {
        workspaceId: workspace.id,
        ...g,
      },
    });
    createdGuestIds.push(guest.id);
    const token = crypto.randomBytes(12).toString("hex");
    await prisma.guestInvitation.create({
      data: {
        workspaceId: workspace.id,
        guestId: guest.id,
        token,
        qrPayload: `EA-${workspace.id.slice(0, 8)}-${token}`,
      },
    });
    await prisma.invitationToken.create({
      data: {
        workspaceId: workspace.id,
        guestId: guest.id,
        token,
      },
    });
  }

  // Digital Invitation (Published Demo)
  const invitation = await prisma.invitation.create({
    data: {
      workspaceId: workspace.id,
      templateId: sageTemplate.id,
      slug: "ahmad-nadia",
      isPublished: true,
      publishedAt: new Date(),
      headline: "The Wedding Of",
      partner1FullName: "Ahmad Fauzi, S.Kom.",
      partner1Parents: "Putra pertama Bapak H. Ridwan & Ibu Hj. Aminah",
      partner2FullName: "Nadia Putri, S.E.",
      partner2Parents: "Putri kedua Bapak Drs. Bambang & Ibu Sri Wahyuni",
      akadTitle: "Akad Nikah",
      akadDate: weddingDate,
      akadTime: "08:00 - 10:00 WIB",
      akadVenue: "Pendopo Kemang & Taman Asri",
      akadAddress: "Jl. Kemang Timur No. 48, Jakarta Selatan",
      receptionTitle: "Resepsi Pernikahan",
      receptionDate: weddingDate,
      receptionTime: "11:00 - 14:00 WIB",
      receptionVenue: "Pendopo Kemang & Taman Asri",
      receptionAddress: "Jl. Kemang Timur No. 48, Jakarta Selatan",
      googleMapsUrl: "https://maps.google.com/?q=Kemang+Jakarta+Selatan",
      loveStory:
        "Berawal dari pertemuan sederhana di proyek kampus tahun 2021, kami belajar bertumbuh bersama hingga akhirnya memantapkan niat membangun keluarga sakinah, mawaddah, warahmah.",
      bankName: "Bank Mandiri",
      bankAccountNo: "1230009876543",
      bankAccountName: "Ahmad Fauzi / Nadia Putri",
      closingMessage:
        "Kehadiran dan doa restu Anda merupakan kado terindah bagi perjalanan baru kami.",
    },
  });

  await prisma.invitationSettings.create({
    data: { invitationId: invitation.id },
  });

  await prisma.rsvpResponse.create({
    data: {
      workspaceId: workspace.id,
      invitationId: invitation.id,
      guestId: createdGuestIds[0] ?? null,
      guestName: "Bapak Hendra Wijaya & Keluarga",
      status: "ATTENDING",
      attendingCount: 4,
      message: "Selamat menempuh hidup baru Ahmad & Nadia! Semoga sakinah mawaddah warahmah.",
    },
  });

  // WhatsApp Templates
  for (const tpl of DEFAULT_MESSAGE_TEMPLATES) {
    await prisma.invitationMessageTemplate.create({
      data: {
        workspaceId: workspace.id,
        name: tpl.name,
        tone: tpl.tone,
        body: tpl.body,
        isDefault: tpl.isDefault,
      },
    });
  }

  // Seating Tables
  const vipTable = await prisma.seatingTable.create({
    data: {
      workspaceId: workspace.id,
      eventType: "RECEPTION",
      name: "Meja VIP Keluarga 1",
      shape: "VIP",
      capacity: 10,
      posX: 40,
      posY: 40,
    },
  });

  if (createdGuestIds[0]) {
    await prisma.seatingAssignment.create({
      data: {
        workspaceId: workspace.id,
        tableId: vipTable.id,
        guestId: createdGuestIds[0],
        seatCount: 4,
      },
    });
  }

  // Documents (KUA)
  const kuaDocs = getDefaultDocumentsForType("KUA");
  for (let i = 0; i < kuaDocs.length; i++) {
    const doc = kuaDocs[i]!;
    await prisma.weddingDocument.create({
      data: {
        workspaceId: workspace.id,
        workflowType: doc.workflowType,
        name: doc.name,
        description: doc.description,
        responsiblePerson: doc.responsiblePerson,
        deadline: addDays(new Date(), 45),
        status: i === 2 ? "VERIFIED" : "PENDING",
        sortOrder: i,
      },
    });
  }

  // Outfits, Rings & Moodboard
  const brideOutfit = await prisma.outfitItem.create({
    data: {
      workspaceId: workspace.id,
      personRole: "BRIDE",
      wearerName: "Nadia Putri",
      attireStyle: "TRADITIONAL",
      name: "Kebaya Akad Ivory & Songket",
      size: "M",
      tailorName: "Rumah Jahit Sekar",
      estimatedPrice: 8_500_000,
      actualPrice: 8_200_000,
      paymentStatus: "DP",
      deliveryStatus: "FITTING",
    },
  });

  await prisma.outfitSchedule.create({
    data: {
      workspaceId: workspace.id,
      outfitId: brideOutfit.id,
      title: "Fitting Pertama Kebaya Akad",
      scheduledAt: addDays(new Date(), 18),
      location: "Rumah Jahit Sekar, Kebayoran",
    },
  });

  await prisma.weddingRing.create({
    data: {
      workspaceId: workspace.id,
      ownerLabel: "COUPLE",
      material: "Emas Putih 18K & Berlian",
      metalType: "White Gold 75%",
      designName: "Classic Solitaire Pair",
      ringSize: "Pria 17 / Wanita 12",
      engravingText: "Ahmad ♥ Nadia",
      vendorName: "Aurum Jewelry Jakarta",
      estimatedPrice: 12_000_000,
      purchaseStatus: "PLANNED",
      deliveryStatus: "NOT_ORDERED",
    },
  });

  await prisma.moodboardItem.createMany({
    data: [
      {
        workspaceId: workspace.id,
        category: "COLOR_PALETTE",
        title: "Sage Green Utama",
        colorHex: "#5C7C67",
        notes: "Warna utama untuk bridesmaid dan pita undangan.",
      },
      {
        workspaceId: workspace.id,
        category: "COLOR_PALETTE",
        title: "Warm Ivory Background",
        colorHex: "#FAF8F5",
        notes: "Nuansa kain pelaminan & taplak meja.",
      },
    ],
  });

  // Rundown
  await prisma.rundownItem.createMany({
    data: [
      {
        workspaceId: workspace.id,
        segment: "AKAD",
        title: "Persiapan & Makeup Mempelai",
        startTime: "05:00",
        endTime: "07:00",
        location: "Ruang Rias Pendopo",
        responsiblePerson: "Tim MUA & WO",
        sortOrder: 0,
      },
      {
        workspaceId: workspace.id,
        segment: "AKAD",
        title: "Prosesi Akad Nikah & Ijab Kabul",
        startTime: "08:00",
        endTime: "09:30",
        location: "Pendopo Utama",
        responsiblePerson: "Penghulu KUA & MC Akad",
        sortOrder: 1,
      },
      {
        workspaceId: workspace.id,
        segment: "RECEPTION",
        title: "Kirab Pengantin & Ramah Tamah Resepsi",
        startTime: "11:00",
        endTime: "14:00",
        location: "Taman Asri Pendopo",
        responsiblePerson: "Wedding Organizer",
        sortOrder: 2,
      },
    ],
  });

  // Gallery Albums, Notes, Notifications, Activity
  await prisma.galleryAlbum.createMany({
    data: [
      { workspaceId: workspace.id, name: "Prewedding", albumType: "PREWEDDING" },
      { workspaceId: workspace.id, name: "Persiapan & Fitting", albumType: "PREPARATION" },
      { workspaceId: workspace.id, name: "Hari Pernikahan", albumType: "WEDDING_DAY" },
    ],
  });

  await prisma.note.create({
    data: {
      workspaceId: workspace.id,
      authorId: nadia.id,
      title: "Catatan Menu Test Food",
      content: "Prioritaskan stall sate ayam, soto betawi, dan es doger untuk tamu keluarga.",
      category: "VENDOR",
      isPinned: true,
    },
  });

  await prisma.notification.create({
    data: {
      workspaceId: workspace.id,
      type: "RSVP",
      title: "Konfirmasi Kehadiran Baru",
      message: "Bapak Hendra Wijaya & Keluarga mengonfirmasi hadir (4 orang).",
      linkUrl: "/app/guests",
    },
  });

  await prisma.activityLog.create({
    data: {
      workspaceId: workspace.id,
      userId: ahmad.id,
      action: "CREATE",
      entityType: "WORKSPACE",
      entityId: workspace.id,
      summary: "Workspace demo Ahmad & Nadia diinisialisasi.",
    },
  });
}

async function seedSaasPlatformAndDemoSubscription() {
  await ensureDefaultPlansAndSettings();

  // Seed Super Admin account
  const adminPasswordHash = await bcrypt.hash("AdminEverAfter123!", 12);
  const adminUser = await prisma.user.upsert({
    where: { email: "admin@everafter.id" },
    update: { name: "Super Admin EverAfter", status: "ACTIVE" },
    create: {
      email: "admin@everafter.id",
      name: "Super Admin EverAfter",
      passwordHash: adminPasswordHash,
      emailVerifiedAt: new Date(),
      profile: {
        create: {
          bio: "Platform Owner & Super Administrator EverAfter",
        },
      },
    },
  });

  await prisma.platformAdmin.upsert({
    where: { userId: adminUser.id },
    update: { role: "SUPER_ADMIN", isActive: true },
    create: {
      userId: adminUser.id,
      role: "SUPER_ADMIN",
      isActive: true,
      mfaEnabled: false,
    },
  });

  // Seed sample promo coupon
  await prisma.coupon.upsert({
    where: { code: "NIKAHBAHAGIA" },
    update: {},
    create: {
      code: "NIKAHBAHAGIA",
      description: "Diskon 20% spesial persiapan pernikahan (maks. Rp 150.000)",
      discountType: "PERCENT",
      discountValue: 20,
      maxDiscountIdr: 150000,
      minPurchaseIdr: 99000,
      maxRedemptions: 500,
      isActive: true,
    },
  });

  // Ensure demo couple workspace ahmad-nadia has active PREMIUM_YEARLY subscription
  const demoWs = await prisma.weddingWorkspace.findUnique({
    where: { slug: "ahmad-nadia" },
    include: {
      subscriptions: { where: { isCurrent: true } },
    },
  });

  if (demoWs && demoWs.subscriptions.length === 0) {
    const yearlyPlan = await prisma.subscriptionPlan.findUnique({
      where: { code: "PREMIUM_YEARLY" },
    });
    const ahmad = await prisma.user.findUnique({
      where: { email: "ahmad@everafter.id" },
    });
    if (yearlyPlan) {
      const now = new Date();
      const expiresAt = addDays(now, yearlyPlan.durationDays ?? 365);
      const graceEndsAt = addDays(expiresAt, yearlyPlan.gracePeriodDays);

      const sub = await prisma.subscription.create({
        data: {
          workspaceId: demoWs.id,
          planId: yearlyPlan.id,
          status: "ACTIVE",
          isCurrent: true,
          startedAt: now,
          expiresAt,
          renewsAt: expiresAt,
          gracePeriodEndsAt: graceEndsAt,
          autoRenew: false,
        },
      });

      const orderId = "EA-SEED-AHMAD-NADIA";
      const payment = await prisma.payment.upsert({
        where: { orderId },
        update: {
          provider: "TRIPAY",
          paymentMethod: "QRIS",
          paymentChannelName: "QRIS",
          paymentGroup: "E-Wallet",
          providerTransactionId: "DEV-TSEED000001",
        },
        create: {
          workspaceId: demoWs.id,
          userId: ahmad?.id ?? null,
          subscriptionId: sub.id,
          planId: yearlyPlan.id,
          orderId,
          idempotencyKey: "seed-ahmad-nadia-premium-yearly",
          provider: "TRIPAY",
          paymentMethod: "QRIS",
          paymentChannelName: "QRIS",
          paymentGroup: "E-Wallet",
          providerTransactionId: "DEV-TSEED000001",
          amountIdr: yearlyPlan.priceIdr,
          discountIdr: 0,
          finalAmountIdr: yearlyPlan.priceIdr,
          status: "PAID",
          paidAt: now,
        },
      });

      await prisma.invoice.upsert({
        where: { invoiceNumber: "INV-EA-SEED-0001" },
        update: {},
        create: {
          invoiceNumber: "INV-EA-SEED-0001",
          workspaceId: demoWs.id,
          subscriptionId: sub.id,
          paymentId: payment.id,
          subtotalIdr: yearlyPlan.priceIdr,
          discountIdr: 0,
          totalIdr: yearlyPlan.priceIdr,
          status: "PAID",
          issuedAt: now,
          paidAt: now,
          notes: "Paket Premium Tahunan — Demo Couple Ahmad & Nadia",
        },
      });
    }
  }

  // Ensure seeded platform setting and existing demo payment reflect TriPay-only
  await prisma.platformSetting.upsert({
    where: { key: "active_payment_providers" },
    update: { value: "TRIPAY" },
    create: {
      key: "active_payment_providers",
      value: "TRIPAY",
      category: "PAYMENT",
      description: "Gateway pembayaran resmi SaaS (TriPay Closed Payment API)",
    },
  });

  await prisma.payment.updateMany({
    where: { orderId: "EA-SEED-AHMAD-NADIA" },
    data: {
      provider: "TRIPAY",
      paymentMethod: "QRIS",
      paymentChannelName: "QRIS",
      paymentGroup: "E-Wallet",
      providerTransactionId: "DEV-TSEED000001",
    },
  });
}

async function main() {
  if (
    process.env.NODE_ENV === "production" &&
    process.env.ALLOW_PRODUCTION_SEED !== "true"
  ) {
    throw new Error(
      "Seed data demo & kredensial default diblokir pada NODE_ENV=production. Set ALLOW_PRODUCTION_SEED=true hanya jika disengaja."
    );
  }
  await ensureSqlitePragmas();
  await seedTemplates();
  await seedDemoCouple();
  await seedSaasPlatformAndDemoSubscription();
  console.log("EverAfter SQLite seed completed successfully.");
}

main()
  .catch((e) => {
    console.error("Seed error:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
