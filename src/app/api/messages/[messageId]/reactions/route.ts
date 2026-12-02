import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser, hasSameOrigin } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { publishMessage } from "@/lib/realtime";
import { areFriends } from "@/lib/friendship";

export const runtime = "nodejs";
const objectId = /^[a-f\\d]{24}$/i;
const schema = z.object({ emoji: z.enum(["👍", "❤️", "😂", "😮", "😢", "🔥"]) });

export async function POST(request: Request, context: { params: Promise<{ messageId: string }> }) {
  if (!hasSameOrigin(request)) return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  const { messageId } = await context.params;
  if (!objectId.test(messageId)) return NextResponse.json({ error: "Message not found." }, { status: 404 });
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Choose a supported reaction." }, { status: 400 });
  const message = await prisma.message.findUnique({ where: { id: messageId }, include: { conversation: { include: { members: { select: { userId: true } } } } } });
  if (!message || !message.conversation.members.some(member => member.userId === user.id) || message.deletedAt) {
    return NextResponse.json({ error: "Message not found." }, { status: 404 });
  }
  if (!message.conversation.isGroup) {
    const other = message.conversation.members.find(member => member.userId !== user.id);
    if (!other || !(await areFriends(user.id, other.userId))) return NextResponse.json({ error: "Friendship required." }, { status: 403 });
  }
  const key = { messageId_userId_emoji: { messageId, userId: user.id, emoji: parsed.data.emoji } };
  const existing = await prisma.messageReaction.findUnique({ where: key });
  if (existing) await prisma.messageReaction.delete({ where: { id: existing.id } });
  else await prisma.messageReaction.create({ data: { messageId, userId: user.id, emoji: parsed.data.emoji } });
  const updated = await prisma.message.findUnique({
    where: { id: messageId },
    include: { sender: { select: { id: true, name: true, avatarUrl: true } }, reactions: true }
  });
  if (updated) publishMessage({ conversationId: updated.conversationId, message: updated });
  return NextResponse.json({ message: updated });
}
