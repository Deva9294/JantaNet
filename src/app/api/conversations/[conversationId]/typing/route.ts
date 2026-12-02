import { NextResponse } from "next/server";
import { getCurrentUser, hasSameOrigin } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { areFriends } from "@/lib/friendship";
import { publishTyping } from "@/lib/realtime";
export const runtime = "nodejs";
const objectId = /^[a-f\d]{24}$/i;

export async function POST(request: Request, context: { params: Promise<{ conversationId: string }> }) {
  if (!hasSameOrigin(request)) return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  const { conversationId } = await context.params;
  if (!objectId.test(conversationId)) return NextResponse.json({ error: "Conversation not found." }, { status: 404 });
  const membership = await prisma.conversationMember.findUnique({
    where: { conversationId_userId: { conversationId, userId: user.id } },
    include: { conversation: { include: { members: { select: { userId: true } } } } }
  });
  if (!membership) return NextResponse.json({ error: "Conversation not found." }, { status: 404 });
  if (!membership.conversation.isGroup) {
    const other = membership.conversation.members.find(member => member.userId !== user.id);
    if (!other || !(await areFriends(user.id, other.userId))) return NextResponse.json({ error: "Friendship required." }, { status: 403 });
  }
  publishTyping({ conversationId, userId: user.id, name: user.name });
  return NextResponse.json({ success: true });
}
