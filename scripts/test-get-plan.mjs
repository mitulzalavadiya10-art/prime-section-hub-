import { getShopPlan } from "../app/subscription.server.ts";

const plan = await getShopPlan("section-app-store-dgwfwebw.myshopify.com");
console.log("Returned Plan:", plan);
process.exit(0);
