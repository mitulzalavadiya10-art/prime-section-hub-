import { callGroqJSON, fetchTopProducts } from "./client";

export async function handleFaqGenerator(admin: any, userInput: string, tone: string, faqCount: number) {
  const topProducts = await fetchTopProducts(admin);
  const productContext = topProducts.map(p => `${p.title}: ${p.description || p.productType}`).join("; ");

  const parsed = await callGroqJSON(
    `You are an expert e-commerce content strategist. Create FAQ content that reduces customer support tickets and increases buyer confidence. Output valid JSON only.`,
    `Store/product description: ${userInput || "Not provided — use product context"}
Top products: ${productContext || "No products found"}
Tone: ${tone} (Professional=formal and precise, Friendly=warm and conversational, Luxury=elegant and exclusive)
Number of FAQs: ${faqCount}

Generate ${faqCount} FAQ question-answer pairs covering: Shipping & Delivery, Returns & Refunds, Product Quality, Payment & Security, Size/Fit (if applicable), Order Tracking, and any product-specific questions.

Return JSON:
{
  "faqs": [
    {
      "question": "string",
      "answer": "string (2-4 sentences, helpful and complete)",
      "category": "Shipping|Returns|Product|Payment|General|Size"
    }
  ],
  "categories_used": ["string"],
  "estimated_support_reduction": "string (e.g. reduces 40% of support inquiries)"
}`,
    1600
  );

  return { success: true, data: parsed };
}
