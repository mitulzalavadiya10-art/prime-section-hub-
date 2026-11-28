import { callGroqJSON, fetchTopProducts } from "./client";

export async function handlePushNotifications(admin: any, campaignType: string, productName: string, discount: string, tone: string) {
  const topProducts = await fetchTopProducts(admin);
  const productContext = productName || (topProducts.length > 0 ? topProducts[0].title : "your products");

  const campaignDescriptions: Record<string, string> = {
    abandoned_cart: "Customer left items in cart without purchasing — win them back",
    flash_sale: "Limited-time discount offer to drive immediate purchases",
    new_arrival: "New product just launched — generate excitement",
    back_in_stock: "Previously sold-out item is available again",
    win_back: "Re-engage inactive customers who haven't purchased in a while",
    loyalty_reward: "Exclusive reward or discount for loyal customers",
  };

  const parsed = await callGroqJSON(
    `You are an expert mobile push notification copywriter for e-commerce. STRICT LIMITS: Title max 35 characters, Body max 75 characters, CTA max 12 characters. Every character counts. Output valid JSON only.`,
    `Campaign type: ${campaignType} — ${campaignDescriptions[campaignType] || campaignType}
Product: ${productContext}
Discount: ${discount || "Not specified"}
Tone: ${tone}

Write 5 UNIQUE push notification variations. Each must have different angles: urgency, FOMO, benefit, curiosity, personalization.

CRITICAL: Title MUST be under 35 chars. Body MUST be under 75 chars. Verify character counts.

Return JSON:
{
  "notifications": [
    {
      "title": "string (MUST be max 35 chars)",
      "body": "string (MUST be max 75 chars)",
      "cta_label": "string (max 12 chars)",
      "emoji": "string (1-2 emojis for the title)",
      "tone": "string (Urgent|FOMO|Benefit|Curious|Personal)",
      "urgency_level": "high|medium|low",
      "title_char_count": 0,
      "body_char_count": 0,
      "why_effective": "string (one sentence)"
    }
  ],
  "best_send_time": "string (e.g. Tuesday-Thursday, 10AM-12PM local time)",
  "frequency_tip": "string (how often to send this campaign type)",
  "ab_test_tip": "string (what to A/B test first)"
}`,
    1400
  );

  return { success: true, data: parsed };
}
