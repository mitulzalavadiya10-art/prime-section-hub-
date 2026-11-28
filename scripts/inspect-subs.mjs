import { PrismaClient } from "@prisma/client";
const db = new PrismaClient();

const subs = await db.shopSubscription.findMany({});
console.log("Subscriptions in DB:", JSON.stringify(subs, null, 2));

await db.$disconnect();
