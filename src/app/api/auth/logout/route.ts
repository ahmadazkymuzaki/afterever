import { NextRequest, NextResponse } from "next/server";
import { destroySession } from "@/lib/auth";
import { getClientIp } from "@/lib/rate-limit";

export async function POST(req: NextRequest) {
  await destroySession({
    requestHeaders: req.headers,
    requestUrl: req.url,
    ipAddress: getClientIp(req.headers),
  });
  return NextResponse.json({ ok: true });
}
