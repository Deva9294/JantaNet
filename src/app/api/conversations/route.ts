import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser, hasSameOrigin } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
export const runtime = "nodejs";
const schema = z.object({ recipientId: z.string().regex(/^[a-f\\d]{24}$/i) });
export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  const memberships = await prisma.conversationMember.findMany({
    where: { userId: user.id },
    include: {
      conversation: {
        include: {
          members: { include: { user: { select: { id: true, name: true, avatarUrl: true } } } },
          messages: { take: 1, orderBy: { createdAt: "desc" }, include: { sender: { select: { id: true, name: true } } } }
        }
      }
    },
    orderBy: { conversation: { updatedAt: "desc" } },
    take: 50
  });
  const conversations = memberships.map(({ conversation }) => ({
    id: conversation.id, title: conversation.title, isGroup: conversation.isGroup,
    updatedAt: conversation.updatedAt,
    members: conversation.members.map(m => m.user),
    lastMessage: conversation.messages[0] || null
  }));
  return NextResponse.json({ conversations });
}
export async function POST(request: Request) {
  if (!hasSameOrigin(request)) return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  const body = await request.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success || parsed.data.recipientId === user.id) return NextResponse.json({ error: "Choose a valid person to message." }, { status: 400 });
  const recipient = await prisma.user.findUnique({ where: { id: parsed.data.recipientId }, select: { id: true } });
  if (!recipient) return NextResponse.json({ error: "User not found." }, { status: 404 });
  const existing = await prisma.conversation.findFirst({
    where: { isGroup: false, AND: [
      { members: { some: { userId: user.id } } },
      { members: { some: { userId: recipient.id } } }
    ] },
    select: { id: true }
  });
  if (existing) return NextResponse.json({ conversationId: existing.id });
  const conversation = await prisma.conversation.create({
    data: { members: { create: [{ userId: user.id }, { userId: recipient.id }] } },
    select: { id: true }
  });
  return NextResponse.json({ conversationId: conversation.id }, { status: 201 });
}
