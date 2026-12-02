import { prisma } from "@/lib/prisma";

export async function areFriends(firstUserId: string, secondUserId: string) {
  const [userAId, userBId] = [firstUserId, secondUserId].sort();
  const friendship = await prisma.friendship.findUnique({
    where: { userAId_userBId: { userAId, userBId } },
    select: { id: true }
  });
  return Boolean(friendship);
}
