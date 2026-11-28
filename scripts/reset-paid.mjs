import { PrismaClient } from "@prisma/client";
const db = new PrismaClient();

await db.installedSection.updateMany({
  where: { sectionId: "shoppable-reels" },
  data: { isActive: false },
});

await db.sectionPurchase.deleteMany({
  where: { sectionId: "shoppable-reels" },
});

await db.$disconnect();
