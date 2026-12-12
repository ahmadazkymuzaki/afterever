import { NextResponse } from "next/server";
import { getActiveWorkspaceForUser, getCurrentUser } from "@/lib/auth";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ user: null }, { status: 401 });
  }

  const active = await getActiveWorkspaceForUser(user.id);
  return NextResponse.json({
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      emailVerifiedAt: user.emailVerifiedAt,
      profile: user.profile,
    },
    workspace: active
      ? {
          id: active.workspace.id,
          name: active.workspace.name,
          slug: active.workspace.slug,
          role: active.role,
        }
      : null,
  });
}
