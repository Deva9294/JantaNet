import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser, hasSameOrigin } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
export const runtime = "nodejs";
const objectId = /^[a-f\d]{24}$/i;
const schema = z.object({ action: z.enum(["accept", "reject"]) });

export async function PATCH(request: Request, context: { params: Promise<{ requestId: string }> }) {
  if (!hasSameOrigin(request)) return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  const { requestId } = await context.params;
  if (!objectId.test(requestId)) return NextResponse.json({ error: "Request not found." }, { status: 404 });
  const body = await request.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Choose accept or reject." }, { status: 400 });
  const pending = await prisma.friendshipRequest.findFirst({ where: { id: requestId, receiverId: user.id, status: "PENDING" }, include: { sender: { select: { id: true, name: true } } } });
  if (!pending) return NextResponse.json({ error: "Pending request not found." }, { status: 404 });
  if (parsed.data.action === "reject") {
    await prisma.friendshipRequest.update({ where: { id: pending.id }, data: { status: "REJECTED" } });
    await prisma.notification.create({ data: { userId: pending.senderId, type: "FRIEND_REQUEST_REJECTED", title: "Friend request update", body: user.name + " declined your friend request.", link: "/friends" } });
    return NextResponse.json({ success: true, status: "REJECTED" });
  }
  const [userAId, userBId] = [user.id, pending.senderId].sort();
  await prisma.$transaction([
    prisma.friendshipRequest.update({ where: { id: pending.id }, data: { status: "ACCEPTED" } }),
    prisma.friendship.upsert({ where: { userAId_userBId: { userAId, userBId } }, create: { userAId, userBId }, update: {} }),
    prisma.notification.create({ data: { userId: pending.senderId, type: "FRIEND_ACCEPTED", title: "Friend request accepted", body: user.name + " accepted your friend request. You can now chat.", link: "/chat" } })
  ]);
  return NextResponse.json({ success: true, status: "ACCEPTED" });
}
