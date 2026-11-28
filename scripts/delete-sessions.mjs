import { PrismaClient } from "@prisma/client";
const db = new PrismaClient();
await db.session.deleteMany({});

await db.$disconnect();
