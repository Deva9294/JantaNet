import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser, hasSameOrigin } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { publishMessage, publishReceipt } from "@/lib/realtime";
import { areFriends } from "@/lib/friendship";
export const runtime = "nodejs";
const schema = z.object({ content: z.string().trim().min(1).max(4000) });
const objectId = /^[a-f\d]{24}$/i;
export async function GET(_request: Request, context: { params: Promise<{ conversationId: string }> }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  const { conversationId } = await context.params;
  if (!objectId.test(conversationId)) return NextResponse.json({ error: "Conversation not found." }, { status: 404 });
  const membership = await prisma.conversationMember.findUnique({ where: { conversationId_userId: { conversationId, userId: user.id } }, include: { conversation: { include: { members: { select: { userId: true } } } } } });
  if (!membership) return NextResponse.json({ error: "Conversation not found." }, { status: 404 });
  if (!membership.conversation.isGroup) {
    const other = membership.conversation.members.find(member => member.userId !== user.id);
    if (!other || !(await areFriends(user.id, other.userId))) return NextResponse.json({ error: "Private chat is available only after the friend request is accepted." }, { status: 403 });
  }
  const messages = await prisma.message.findMany({
    where: { conversationId }, take: 100, orderBy: { createdAt: "desc" },
    include: { sender: { select: { id: true, name: true, avatarUrl: true } }, reactions: true }
  });
  const readAt = new Date();
  const deliveredAt = readAt;
  await prisma.conversationMember.update({ where: { conversationId_userId: { conversationId, userId: user.id } }, data: { lastReadAt: readAt, lastDeliveredAt: deliveredAt } });
  publishReceipt({ conversationId, userId: user.id, readAt, deliveredAt });
  return NextResponse.json({ messages: messages.reverse() });
}
export async function POST(request: Request, context: { params: Promise<{ conversationId: string }> }) {
  if (!hasSameOrigin(request)) return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  const { conversationId } = await context.params;
  if (!objectId.test(conversationId)) return NextResponse.json({ error: "Conversation not found." }, { status: 404 });
  const body = await request.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Message must contain 1–4000 characters." }, { status: 400 });
  const membership = await prisma.conversationMember.findUnique({ where: { conversationId_userId: { conversationId, userId: user.id } }, include: { conversation: { include: { members: { select: { userId: true } } } } } });
  if (!membership) return NextResponse.json({ error: "Conversation not found." }, { status: 404 });
  if (!membership.conversation.isGroup) {
    const other = membership.conversation.members.find(member => member.userId !== user.id);
    if (!other || !(await areFriends(user.id, other.userId))) return NextResponse.json({ error: "Private chat is available only after the friend request is accepted." }, { status: 403 });
  }
  const message = await prisma.message.create({
    data: { conversationId, senderId: user.id, content: parsed.data.content },
    include: { sender: { select: { id: true, name: true, avatarUrl: true } }, reactions: true }
  });
  await prisma.conversation.update({ where: { id: conversationId }, data: { updatedAt: new Date() } });
  publishMessage({ conversationId, message });
  return NextResponse.json({ message }, { status: 201 });
}
