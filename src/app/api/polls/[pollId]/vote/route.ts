import { NextResponse } from "next/server";
import { getCurrentUser, hasSameOrigin } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

const objectIdPattern = /^[a-f0-9]{24}$/i;

export async function POST(req: Request, ctx: { params: Promise<{ pollId: string }> }) {
  if (!hasSameOrigin(req)) {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  }

  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  const { pollId } = await ctx.params;
  if (!objectIdPattern.test(pollId)) {
    return NextResponse.json({ error: "Poll not found." }, { status: 404 });
  }

  const body = await req.json().catch(() => null);
  const optionId = typeof body?.optionId === "string" ? body.optionId : "";
  if (!objectIdPattern.test(optionId)) {
    return NextResponse.json({ error: "Invalid poll option." }, { status: 400 });
  }

  const option = await prisma.pollOption.findFirst({
    where: { id: optionId, pollId },
    select: { id: true }
  });
  if (!option) {
    return NextResponse.json({ error: "Invalid poll option." }, { status: 400 });
  }

  try {
    await prisma.pollVote.create({ data: { pollId, optionId, userId: user.id } });
    return NextResponse.json({ voted: true });
  } catch (error) {
    // The compound unique index is the final guard against simultaneous double-votes.
    if (typeof error === "object" && error !== null && "code" in error && error.code === "P2002") {
      return NextResponse.json({ error: "You have already voted in this poll." }, { status: 409 });
    }
    console.error("Poll vote failed", error);
    return NextResponse.json({ error: "Unable to record your vote right now." }, { status: 500 });
  }
}
