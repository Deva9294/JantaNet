import { createHash } from "node:crypto";
import { NextResponse } from "next/server";
import { hash } from "bcryptjs";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { hasSameOrigin } from "@/lib/auth";

export const runtime = "nodejs";

const schema = z.object({
  token: z.string().min(40).max(100),
  password: z.string().min(10).max(72)
});

export async function POST(request: Request) {
  if (!hasSameOrigin(request)) {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  }

  const body = await request.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success || Buffer.byteLength(parsed.data?.password ?? "", "utf8") > 72) {
    return NextResponse.json({ error: "Use a valid reset link and a password of 10–72 characters." }, { status: 400 });
  }

  try {
    const tokenHash = createHash("sha256").update(parsed.data.token).digest("hex");
    const resetToken = await prisma.passwordResetToken.findUnique({ where: { tokenHash } });
    if (!resetToken || resetToken.usedAt || resetToken.expiresAt <= new Date()) {
      return NextResponse.json({ error: "This password reset link is invalid or has expired. Request a new one." }, { status: 400 });
    }

    const passwordHash = await hash(parsed.data.password, 12);
    const completed = await prisma.$transaction(async tx => {
      const claimed = await tx.passwordResetToken.updateMany({
        where: { id: resetToken.id, usedAt: null, expiresAt: { gt: new Date() } },
        data: { usedAt: new Date() }
      });
      if (claimed.count !== 1) return false;
      await tx.user.update({ where: { id: resetToken.userId }, data: { passwordHash } });
      await tx.session.deleteMany({ where: { userId: resetToken.userId } });
      await tx.passwordResetToken.deleteMany({ where: { userId: resetToken.userId, id: { not: resetToken.id } } });
      return true;
    });

    if (!completed) {
      return NextResponse.json({ error: "This password reset link is invalid or has expired. Request a new one." }, { status: 400 });
    }
    return NextResponse.json({ success: true, message: "Password updated. Please sign in again." });
  } catch (error) {
    console.error("Password reset completion failed", error);
    return NextResponse.json({ error: "Unable to reset your password right now." }, { status: 500 });
  }
}
