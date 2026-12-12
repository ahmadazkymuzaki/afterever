import { NextResponse } from "next/server";
import { getCurrentAdminSession } from "@/lib/admin-auth";

export async function GET() {
  const session = await getCurrentAdminSession();
  if (!session) {
    return NextResponse.json({ admin: null }, { status: 401 });
  }

  return NextResponse.json({
    admin: {
      id: session.admin.id,
      role: session.admin.role,
      mfaEnabled: session.admin.mfaEnabled,
      mfaVerified: session.mfaVerified,
      user: session.admin.user,
    },
  });
}
