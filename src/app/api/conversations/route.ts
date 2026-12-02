import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser, hasSameOrigin } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { areFriends } from "@/lib/friendship";
export const runtime = "nodejs";
const directSchema = z.object({ recipientId: z.string().regex(/^[a-f\d]{24}$/i) });
const groupSchema = z.object({ recipientIds: z.array(z.string().regex(/^[a-f\d]{24}$/i)).min(2).max(20), title: z.string().trim().min(2).max(80) });
export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  const memberships = await prisma.conversationMember.findMany({
    where: { userId: user.id },
    include: { conversation: { include: {
      members: { include: { user: { select: { id: true, name: true, avatarUrl: true, lastSeenAt: true } } } },
      messages: { take: 1, orderBy: { createdAt: "desc" }, include: { sender: { select: { id: true, name: true } } } }
    } } },
    orderBy: { conversation: { updatedAt: "desc" } }, take: 50
  });
  const visible = await Promise.all(memberships.map(async ({ conversation }) => {
    if (conversation.isGroup) return true;
    const other = conversation.members.find(member => member.userId !== user.id);
    return Boolean(other && await areFriends(user.id, other.userId));
  }));
  const conversations = memberships.filter((_, index) => visible[index]).map(({ conversation }) => ({
    id: conversation.id, title: conversation.title, isGroup: conversation.isGroup,
    updatedAt: conversation.updatedAt, members: conversation.members.map(m => ({ ...m.user, role: m.role, lastReadAt: m.lastReadAt, lastDeliveredAt: m.lastDeliveredAt })),
    lastMessage: conversation.messages[0] || null
  }));
  return NextResponse.json({ conversations });
}
export async function POST(request: Request) {
  if (!hasSameOrigin(request)) return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  const body = await request.json().catch(() => null);
  const parsed = z.union([directSchema, groupSchema]).safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Choose valid chat participants." }, { status: 400 });
  if ("recipientIds" in parsed.data) {
    const recipientIds = [...new Set(parsed.data.recipientIds)].filter(id => id !== user.id);
    if (recipientIds.length < 2) return NextResponse.json({ error: "A group chat needs at least two other members." }, { status: 400 });
    const people = await prisma.user.findMany({ where: { id: { in: recipientIds } }, select: { id: true } });
    if (people.length !== recipientIds.length) return NextResponse.json({ error: "One or more members were not found." }, { status: 404 });
    const friendChecks = await Promise.all(recipientIds.map(id => areFriends(user.id, id)));
    if (friendChecks.some(isFriend => !isFriend)) return NextResponse.json({ error: "Group chats can be created only with accepted friends." }, { status: 403 });
    const conversation = await prisma.conversation.create({
      data: { title: parsed.data.title, isGroup: true, members: { create: [{ userId: user.id, role: "ADMIN" }, ...recipientIds.map(userId => ({ userId, role: "MEMBER" }))] } },
      select: { id: true }
    });
    return NextResponse.json({ conversationId: conversation.id }, { status: 201 });
  }
  if (parsed.data.recipientId === user.id) return NextResponse.json({ error: "Choose another person." }, { status: 400 });
  const recipient = await prisma.user.findUnique({ where: { id: parsed.data.recipientId }, select: { id: true } });
  if (!recipient) return NextResponse.json({ error: "User not found." }, { status: 404 });
  if (!(await areFriends(user.id, recipient.id))) return NextResponse.json({ error: "Send a friend request and wait until it is accepted before starting a private chat." }, { status: 403 });
  const existing = await prisma.conversation.findFirst({ where: { isGroup: false, AND: [
    { members: { some: { userId: user.id } } }, { members: { some: { userId: recipient.id } } }
  ] }, select: { id: true } });
  if (existing) return NextResponse.json({ conversationId: existing.id });
  const conversation = await prisma.conversation.create({ data: { members: { create: [{ userId: user.id }, { userId: recipient.id }] } }, select: { id: true } });
  return NextResponse.json({ conversationId: conversation.id }, { status: 201 });
}
