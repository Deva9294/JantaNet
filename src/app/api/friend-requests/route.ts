import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser, hasSameOrigin } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
export const runtime = "nodejs";
const objectId = /^[a-f\d]{24}$/i;
const schema = z.object({ recipientId: z.string().regex(objectId) });

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  const [incoming, outgoing] = await Promise.all([
    prisma.friendshipRequest.findMany({ where: { receiverId: user.id, status: "PENDING" }, orderBy: { createdAt: "desc" }, take: 50, include: { sender: { select: { id: true, name: true, avatarUrl: true, bio: true } } } }),
    prisma.friendshipRequest.findMany({ where: { senderId: user.id, status: "PENDING" }, orderBy: { createdAt: "desc" }, take: 50, include: { receiver: { select: { id: true, name: true, avatarUrl: true, bio: true } } } })
  ]);
  return NextResponse.json({ incoming, outgoing });
}

export async function POST(request: Request) {
  if (!hasSameOrigin(request)) return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  const body = await request.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success || parsed.data.recipientId === user.id) return NextResponse.json({ error: "Choose a valid member." }, { status: 400 });
  const recipient = await prisma.user.findUnique({ where: { id: parsed.data.recipientId }, select: { id: true, name: true } });
  if (!recipient) return NextResponse.json({ error: "Member not found." }, { status: 404 });
  const [a,b] = [user.id, recipient.id].sort();
  const existingFriendship = await prisma.friendship.findUnique({ where: { userAId_userBId: { userAId: a, userBId: b } }, select: { id: true } });
  if (existingFriendship) return NextResponse.json({ error: "You are already friends." }, { status: 409 });
  const reverse = await prisma.friendshipRequest.findFirst({ where: { senderId: recipient.id, receiverId: user.id, status: "PENDING" }, select: { id: true } });
  if (reverse) return NextResponse.json({ error: "This member has already sent you a request. Accept it from Friend Requests." }, { status: 409 });
  const previous = await prisma.friendshipRequest.findUnique({ where: { senderId_receiverId: { senderId: user.id, receiverId: recipient.id } } });
  if (previous?.status === "PENDING") return NextResponse.json({ request: previous, message: "Friend request already sent." });
  const friendRequest = await prisma.friendshipRequest.upsert({
    where: { senderId_receiverId: { senderId: user.id, receiverId: recipient.id } },
    create: { senderId: user.id, receiverId: recipient.id },
    update: { status: "PENDING", updatedAt: new Date() }
  });
  await prisma.notification.create({ data: { userId: recipient.id, type: "FRIEND_REQUEST", title: "New friend request", body: user.name + " sent you a friend request.", link: "/friends" } });
  return NextResponse.json({ request: friendRequest }, { status: 201 });
}
