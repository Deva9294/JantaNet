import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { subscribeToConversation } from "@/lib/realtime";
import { areFriends } from "@/lib/friendship";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const objectId = /^[a-f\d]{24}$/i;

export async function GET(request: Request, context: { params: Promise<{ conversationId: string }> }) {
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
    if (!other || !(await areFriends(user.id, other.userId))) return NextResponse.json({ error: "Private chat is available only after the friend request is accepted." }, { status: 403 });
  }

  const encoder = new TextEncoder();
  let unsubscribe = () => {};
  let heartbeat: ReturnType<typeof setInterval> | undefined;
  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      const send = (payload: unknown) => {
        try { controller.enqueue(encoder.encode(`data: ${JSON.stringify(payload)}\\n\\n`)); } catch { /* client disconnected */ }
      };
      send({ type: "connected" });
      unsubscribe = subscribeToConversation(conversationId, (event) => send(event));
      heartbeat = setInterval(() => {
        try { controller.enqueue(encoder.encode(": keep-alive\\n\\n")); } catch { /* client disconnected */ }
      }, 25000);
      request.signal.addEventListener("abort", () => {
        unsubscribe();
        if (heartbeat) clearInterval(heartbeat);
        try { controller.close(); } catch { /* already closed */ }
      }, { once: true });
    },
    cancel() {
      unsubscribe();
      if (heartbeat) clearInterval(heartbeat);
    }
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no"
    }
  });
}
