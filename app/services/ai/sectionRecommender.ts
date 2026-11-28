import { callGroqJSON, fetchTopProducts } from "./client";

export async function handleSectionRecommender(admin: any, installedSections: string) {
  const topProducts = await fetchTopProducts(admin);
  const productContext = topProducts.map(p => `- ${p.title} (${p.productType})`).join("\n");

  const parsed = await callGroqJSON(
    `You are a Shopify conversion rate optimization expert. Analyze a store's installed sections and top products, then recommend missing high-impact sections. Always return valid JSON.`,
    `Installed sections: ${installedSections || "None yet"}
Top products: ${productContext || "No products found"}

Recommend 5 missing sections from this list that would boost conversions the most:
[Loved By Customers, Trust Badges Bar, FAQ Accordion, Hero Split Banner, Newsletter Signup, Shoppable Reels, Collection Arch Slider, Instagram Reels Feed, Countdown Timer, Product Feature Grid, Before/After Slider, Video Background Hero, Testimonial Carousel, Social Proof Counter]

Return JSON:
{
  "store_type": "string describing store niche",
  "biggest_gap": "one sentence about the most critical missing element",
  "recommendations": [
    {
      "section_name": "string",
      "category": "Trust|Engagement|Social|Urgency|Navigation",
      "reason": "one sentence why this section will help this specific store",
      "priority": "high|medium|low",
      "expected_impact": "short impact description e.g. +12% trust",
      "search_query": "keyword to search in section library"
    }
  ]
}`,
    1200
  );

  return { success: true, data: { recommendations: parsed, topProducts } };
}
