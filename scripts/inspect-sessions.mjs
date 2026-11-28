import { PrismaClient } from "@prisma/client";
const db = new PrismaClient();

const sessions = await db.session.findMany({});
console.log("Sessions in DB:", JSON.stringify(sessions, null, 2));

await db.$disconnect();
