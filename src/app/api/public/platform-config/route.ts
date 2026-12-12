import { NextResponse } from "next/server";
import { getOtpChannelAvailability } from "@/lib/otp";
import { getPublicPlatformSettings } from "@/lib/settings/service";

export async function GET() {
  try {
    const [publicSettings, otpAvailability] = await Promise.all([
      getPublicPlatformSettings(),
      getOtpChannelAvailability(),
    ]);

    return NextResponse.json({
      ...publicSettings,
      otpEmailAvailable: otpAvailability.emailAvailable,
      otpWhatsappAvailable: otpAvailability.whatsappAvailable,
    });
  } catch {
    return NextResponse.json(
      { error: "Gagal memuat konfigurasi publik platform." },
      { status: 500 }
    );
  }
}
