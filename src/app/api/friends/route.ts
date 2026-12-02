import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
export const runtime = "nodejs";
export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  const rows = await prisma.friendship.findMany({
    where: { OR: [{ userAId: user.id }, { userBId: user.id }] },
    orderBy: { createdAt: "desc" }, take: 500,
    include: { userA: { select: { id: true, name: true, avatarUrl: true, bio: true } }, userB: { select: { id: true, name: true, avatarUrl: true, bio: true } } }
  });
  return NextResponse.json({ friends: rows.map(row => row.userAId === user.id ? row.userB : row.userA) });
}
