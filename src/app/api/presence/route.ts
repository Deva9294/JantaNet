import { NextResponse } from "next/server";
import { getCurrentUser, hasSameOrigin } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

export async function POST(request: Request) {
  if (!hasSameOrigin(request)) return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  const lastSeenAt = new Date();
  await prisma.user.update({ where: { id: user.id }, data: { lastSeenAt } });
  return NextResponse.json({ ok: true, lastSeenAt });
}
