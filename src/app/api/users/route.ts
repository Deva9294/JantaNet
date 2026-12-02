import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
export const runtime = "nodejs";
export async function GET(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  const query = new URL(request.url).searchParams.get("q")?.trim() || "";
  if (query.length < 2) return NextResponse.json({ users: [] });
  const users = await prisma.user.findMany({
    where: { id: { not: user.id }, name: { contains: query, mode: "insensitive" } },
    take: 12, orderBy: { name: "asc" },
    select: { id: true, name: true, avatarUrl: true, bio: true }
  });
  return NextResponse.json({ users });
}
