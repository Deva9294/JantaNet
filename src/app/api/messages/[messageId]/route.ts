import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser, hasSameOrigin } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { publishMessage } from "@/lib/realtime";
import { areFriends } from "@/lib/friendship";

export const runtime = "nodejs";
const objectId = /^[a-f\\d]{24}$/i;
const schema = z.object({ content: z.string().trim().min(1).max(4000) });

async function ownedMessage(messageId: string, userId: string) {
  const message = await prisma.message.findFirst({
    where: { id: messageId, senderId: userId },
    include: { conversation: { include: { members: { select: { userId: true } } } } }
  });
  if (!message || !message.conversation.members.some(member => member.userId === userId)) return null;
  if (!message.conversation.isGroup) {
    const other = message.conversation.members.find(member => member.userId !== userId);
    if (!other || !(await areFriends(userId, other.userId))) return null;
  }
  return message;
}

export async function PATCH(request: Request, context: { params: Promise<{ messageId: string }> }) {
  if (!hasSameOrigin(request)) return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  const { messageId } = await context.params;
  if (!objectId.test(messageId)) return NextResponse.json({ error: "Message not found." }, { status: 404 });
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Message must contain 1–4000 characters." }, { status: 400 });
  const existing = await ownedMessage(messageId, user.id);
  if (!existing || existing.deletedAt) return NextResponse.json({ error: "Message not found or cannot be edited." }, { status: 404 });
  const message = await prisma.message.update({
    where: { id: messageId },
    data: { content: parsed.data.content, editedAt: new Date() },
    include: { sender: { select: { id: true, name: true, avatarUrl: true } }, reactions: true }
  });
  publishMessage({ conversationId: message.conversationId, message });
  return NextResponse.json({ message });
}

export async function DELETE(request: Request, context: { params: Promise<{ messageId: string }> }) {
  if (!hasSameOrigin(request)) return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  const { messageId } = await context.params;
  if (!objectId.test(messageId)) return NextResponse.json({ error: "Message not found." }, { status: 404 });
  const existing = await ownedMessage(messageId, user.id);
  if (!existing || existing.deletedAt) return NextResponse.json({ error: "Message not found or already deleted." }, { status: 404 });
  const message = await prisma.message.update({
    where: { id: messageId },
    data: { content: "This message was deleted.", deletedAt: new Date(), editedAt: null },
    include: { sender: { select: { id: true, name: true, avatarUrl: true } }, reactions: true }
  });
  await prisma.messageReaction.deleteMany({ where: { messageId } });
  publishMessage({ conversationId: message.conversationId, message: { ...message, reactions: [] } });
  return NextResponse.json({ success: true });
}
