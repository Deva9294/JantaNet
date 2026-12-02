import { NextResponse } from "next/server";
import { getCurrentUser, hasSameOrigin } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";
const objectId = /^[a-f\\d]{24}$/i;

export async function DELETE(request: Request, context: { params: Promise<{ conversationId: string; memberId: string }> }) {
  if (!hasSameOrigin(request)) return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  const { conversationId, memberId } = await context.params;
  if (!objectId.test(conversationId) || !objectId.test(memberId)) return NextResponse.json({ error: "Group member not found." }, { status: 404 });
  const [group, actor, target] = await Promise.all([
    prisma.conversation.findUnique({ where: { id: conversationId }, select: { isGroup: true } }),
    prisma.conversationMember.findUnique({ where: { conversationId_userId: { conversationId, userId: user.id } } }),
    prisma.conversationMember.findUnique({ where: { conversationId_userId: { conversationId, userId: memberId } } })
  ]);
  if (!group?.isGroup || !actor || !target) return NextResponse.json({ error: "Group or member not found." }, { status: 404 });
  if (actor.role !== "ADMIN") return NextResponse.json({ error: "Only group admins can remove members." }, { status: 403 });
  if (memberId === user.id) return NextResponse.json({ error: "Admins cannot remove themselves. Transfer admin first." }, { status: 400 });
  await prisma.conversationMember.delete({ where: { conversationId_userId: { conversationId, userId: memberId } } });
  return NextResponse.json({ ok: true });
}
