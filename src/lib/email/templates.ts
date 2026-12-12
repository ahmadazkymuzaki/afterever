export type EmailTemplateEvent =
  | "OTP"
  | "REGISTRATION"
  | "EMAIL_VERIFICATION"
  | "PASSWORD_RESET"
  | "PAYMENT_SUCCESS"
  | "PAYMENT_FAILED"
  | "INVOICE"
  | "SUBSCRIPTION_EXPIRING"
  | "PLATFORM_ANNOUNCEMENT"
  | "TEST_EMAIL";

export interface EmailBrandContext {
  platformName: string;
  platformLogoUrl?: string;
  supportEmail: string;
  appUrl: string;
}

export interface RenderedEmailTemplate {
  subject: string;
  html: string;
  text: string;
}

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function isSafeHttpUrl(url: string | undefined): string | null {
  if (!url) return null;
  try {
    const parsed = new URL(url);
    if (parsed.protocol === "http:" || parsed.protocol === "https:") {
      return parsed.toString();
    }
  } catch {
    // ignore invalid URL
  }
  return null;
}

export function renderPlatformEmailTemplate(params: {
  event: EmailTemplateEvent;
  brand: EmailBrandContext;
  recipientName?: string;
  data: Record<string, string | number | undefined>;
}): RenderedEmailTemplate {
  const { event, brand, data } = params;
  const brandName = brand.platformName || "EverAfter";
  const recipientName = params.recipientName?.trim() || "Sahabat EverAfter";
  const safeLogo = isSafeHttpUrl(brand.platformLogoUrl);

  let subject = `[${brandName}] Pemberitahuan Sistem`;
  let heading = "Pemberitahuan Sistem";
  let intro = "";
  let highlightBox = "";
  let ctaLabel = "";
  let ctaUrl = "";
  let footnote = `Jika Anda membutuhkan bantuan, hubungi kami melalui ${brand.supportEmail}.`;

  switch (event) {
    case "OTP": {
      const code = String(data.code ?? "------");
      const ttl = String(data.ttlMinutes ?? 5);
      subject = `Kode Verifikasi OTP ${brandName}`;
      heading = "Kode Verifikasi Satu Kali (OTP)";
      intro = `Halo ${recipientName}, gunakan kode verifikasi berikut untuk menyelesaikan proses autentikasi akun Anda. Kode ini berlaku selama ${ttl} menit.`;
      highlightBox = `<div style="margin:24px 0;padding:18px;border-radius:14px;background:#EBF1EC;border:1px solid #C8D9CC;text-align:center;">
        <div style="font-size:12px;letter-spacing:2px;text-transform:uppercase;color:#476251;font-weight:600;">Kode OTP Anda</div>
        <div style="margin-top:8px;font-size:32px;letter-spacing:8px;font-weight:700;color:#1F2421;font-family:monospace;">${escapeHtml(code)}</div>
      </div>`;
      footnote = "Jangan pernah membagikan kode ini kepada siapa pun, termasuk pihak yang mengaku dari tim kami.";
      break;
    }
    case "REGISTRATION": {
      subject = `Selamat Datang di ${brandName}`;
      heading = "Selamat Datang di Perjalanan Pernikahan Anda";
      intro = `Halo ${recipientName}, akun ${brandName} Anda telah berhasil dibuat. Mulai kelola anggaran, checklist, vendor, tamu, hingga undangan digital dalam satu workspace bersama pasangan.`;
      ctaLabel = "Buka Workspace Pernikahan";
      ctaUrl = isSafeHttpUrl(String(data.dashboardUrl ?? `${brand.appUrl}/onboarding`)) ?? brand.appUrl;
      break;
    }
    case "EMAIL_VERIFICATION": {
      const verifyUrl = isSafeHttpUrl(String(data.verificationUrl ?? "")) ?? brand.appUrl;
      subject = `Verifikasi Alamat Email Anda — ${brandName}`;
      heading = "Verifikasi Alamat Email";
      intro = `Halo ${recipientName}, silakan konfirmasi kepemilikan alamat email Anda dengan mengklik tombol di bawah ini.`;
      ctaLabel = "Verifikasi Email Sekarang";
      ctaUrl = verifyUrl;
      footnote = "Jika tombol tidak berfungsi, salin tautan verifikasi ini ke browser Anda: " + verifyUrl;
      break;
    }
    case "PASSWORD_RESET": {
      const resetUrl = isSafeHttpUrl(String(data.resetUrl ?? "")) ?? brand.appUrl;
      subject = `Reset Kata Sandi Akun ${brandName}`;
      heading = "Pengaturan Ulang Kata Sandi";
      intro = `Halo ${recipientName}, kami menerima permintaan pengaturan ulang kata sandi akun Anda. Tautan ini berlaku selama 60 menit.`;
      ctaLabel = "Atur Ulang Kata Sandi";
      ctaUrl = resetUrl;
      footnote = "Jika Anda tidak merasa meminta reset kata sandi, abaikan email ini.";
      break;
    }
    case "PAYMENT_SUCCESS": {
      const planName = String(data.planName ?? "Premium");
      const orderId = String(data.orderId ?? "-");
      const amount = String(data.amountFormatted ?? "-");
      subject = `Pembayaran Berhasil — Paket ${planName} Aktif (${orderId})`;
      heading = "Pembayaran Terverifikasi";
      intro = `Terima kasih, ${recipientName}. Pembayaran Anda telah diverifikasi dan paket langganan kini aktif.`;
      highlightBox = `<div style="margin:20px 0;padding:16px;border-radius:12px;background:#FAF8F5;border:1px solid #EFEAE2;">
        <p style="margin:4px 0;"><strong>Nomor Order:</strong> ${escapeHtml(orderId)}</p>
        <p style="margin:4px 0;"><strong>Paket:</strong> ${escapeHtml(planName)}</p>
        <p style="margin:4px 0;"><strong>Total Dibayar:</strong> ${escapeHtml(amount)}</p>
      </div>`;
      ctaLabel = "Lihat Detail Langganan";
      ctaUrl = `${brand.appUrl}/app/billing`;
      break;
    }
    case "PAYMENT_FAILED": {
      const orderId = String(data.orderId ?? "-");
      const statusLabel = String(data.status ?? "GAGAL");
      subject = `Transaksi Pembayaran ${statusLabel} (${orderId}) — ${brandName}`;
      heading = "Status Pembayaran Belum Berhasil";
      intro = `Halo ${recipientName}, transaksi pembayaran dengan referensi ${orderId} berstatus ${statusLabel}. Anda dapat membuat checkout baru kapan saja melalui halaman langganan.`;
      ctaLabel = "Buka Halaman Billing";
      ctaUrl = `${brand.appUrl}/app/billing`;
      break;
    }
    case "INVOICE": {
      const invoiceNo = String(data.invoiceNumber ?? "-");
      const planName = String(data.planName ?? "Premium");
      const totalFormatted = String(data.amountFormatted ?? "-");
      subject = `Invoice Pembayaran ${invoiceNo} — ${brandName}`;
      heading = `Invoice ${invoiceNo}`;
      intro = `Berikut ringkasan invoice resmi pembayaran paket langganan ${brandName} Anda.`;
      highlightBox = `<div style="margin:20px 0;padding:16px;border-radius:12px;background:#FAF8F5;border:1px solid #EFEAE2;">
        <p style="margin:4px 0;"><strong>Nomor Invoice:</strong> ${escapeHtml(invoiceNo)}</p>
        <p style="margin:4px 0;"><strong>Paket:</strong> ${escapeHtml(planName)}</p>
        <p style="margin:4px 0;"><strong>Total Tagihan:</strong> ${escapeHtml(totalFormatted)}</p>
        <p style="margin:4px 0;"><strong>Status:</strong> LUNAS</p>
      </div>`;
      ctaLabel = "Lihat Riwayat Invoice";
      ctaUrl = `${brand.appUrl}/app/billing`;
      break;
    }
    case "SUBSCRIPTION_EXPIRING": {
      const planName = String(data.planName ?? "Premium");
      const workspaceName = String(data.workspaceName ?? "Workspace Anda");
      const graceDate = String(data.graceEndDate ?? "-");
      subject = `Pengingat Perpanjangan Paket ${planName} — ${brandName}`;
      heading = "Paket Langganan Memasuki Masa Tenggang";
      intro = `Halo ${recipientName}, langganan paket ${planName} untuk "${workspaceName}" telah melewati tanggal perpanjangan dan saat ini berada dalam masa tenggang hingga ${graceDate}. Seluruh data perencanaan Anda tetap aman.`;
      ctaLabel = "Perpanjang Paket Sekarang";
      ctaUrl = `${brand.appUrl}/app/billing/plans`;
      break;
    }
    case "PLATFORM_ANNOUNCEMENT": {
      const customSubject = String(data.subject ?? `Pengumuman Resmi ${brandName}`);
      const message = String(data.message ?? "");
      subject = customSubject;
      heading = customSubject;
      intro = message;
      break;
    }
    case "TEST_EMAIL":
    default: {
      const note = String(
        data.message ??
          "Ini adalah email pengujian koneksi dari Konsol Super Admin EverAfter. Konfigurasi SMTP/Email Anda berfungsi dengan baik."
      );
      subject = `[Uji Koneksi Email] ${brandName}`;
      heading = "Pengujian Layanan Email Berhasil";
      intro = note;
      highlightBox = `<div style="margin:20px 0;padding:14px;border-radius:12px;background:#EBF1EC;border:1px solid #C8D9CC;color:#334E3C;font-size:13px;">
        Status: Pengiriman email dari platform <strong>${escapeHtml(brandName)}</strong> berjalan normal.
      </div>`;
      break;
    }
  }

  const logoMarkup = safeLogo
    ? `<img src="${escapeHtml(safeLogo)}" alt="${escapeHtml(brandName)}" style="height:36px;max-width:180px;object-fit:contain;margin-bottom:8px;" />`
    : `<div style="font-size:24px;font-weight:700;color:#FAF8F5;letter-spacing:0.5px;">${escapeHtml(brandName)}</div>`;

  const ctaMarkup = ctaUrl
    ? `<div style="margin:24px 0;text-align:center;">
        <a href="${escapeHtml(ctaUrl)}" style="display:inline-block;padding:12px 24px;border-radius:999px;background:#5C7C67;color:#FFFFFF;text-decoration:none;font-weight:600;font-size:14px;">${escapeHtml(ctaLabel || "Buka Aplikasi")}</a>
      </div>`
    : "";

  const html = `<!DOCTYPE html>
<html lang="id">
<head><meta charset="utf-8" /><meta name="viewport" content="width=device-width,initial-scale=1" /></head>
<body style="margin:0;padding:24px;background:#FAF8F5;color:#1F2421;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;line-height:1.6;">
  <div style="max-width:560px;margin:0 auto;background:#FFFFFF;border:1px solid #EFEAE2;border-radius:20px;overflow:hidden;">
    <div style="background:#18211C;padding:24px 28px;text-align:center;">
      ${logoMarkup}
      <div style="font-size:11px;color:#A8B7AD;letter-spacing:1.4px;text-transform:uppercase;margin-top:4px;">Your Wedding, Beautifully Planned.</div>
    </div>
    <div style="padding:28px;">
      <h1 style="margin:0 0 12px;font-size:20px;font-weight:700;color:#1F2421;">${escapeHtml(heading)}</h1>
      <p style="margin:0;font-size:14px;color:#424B45;">${escapeHtml(intro)}</p>
      ${highlightBox}
      ${ctaMarkup}
      <hr style="border:none;border-top:1px solid #EFEAE2;margin:24px 0 16px;" />
      <p style="margin:0;font-size:12px;color:#647068;">${escapeHtml(footnote)}</p>
    </div>
    <div style="background:#FAF8F5;padding:14px 28px;text-align:center;font-size:11px;color:#8B948D;">
      © ${new Date().getFullYear()} ${escapeHtml(brandName)} · ${escapeHtml(brand.supportEmail)}
    </div>
  </div>
</body>
</html>`;

  const textLines = [
    `${brandName} — ${heading}`,
    "",
    intro,
    data.code ? `Kode OTP: ${data.code}` : "",
    ctaUrl ? `${ctaLabel || "Tautan"}: ${ctaUrl}` : "",
    "",
    footnote,
  ].filter((line) => line !== "");

  return {
    subject,
    html,
    text: textLines.join("\n"),
  };
}
