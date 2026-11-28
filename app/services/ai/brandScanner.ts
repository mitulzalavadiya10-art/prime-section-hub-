import { callGroq, fetchThemeColors, fetchTopProducts } from "./client";

export async function handleBrandScan(admin: any, shop: string, accessToken: string) {
  const [themeColors, topProducts] = await Promise.all([
    fetchThemeColors(admin, shop, accessToken),
    fetchTopProducts(admin),
  ]);

  const colorList = Object.entries(themeColors)
    .map(([k, v]) => `${k}: ${v}`)
    .join("\n");

  const productContext = topProducts
    .map((p) => `- ${p.title} (${p.productType}): ${p.description || ""}`)
    .join("\n");

  const systemPrompt = `You are a senior Shopify UI/UX specialist and brand strategist. Analyze store information and return structured JSON.`;
  const userPrompt = `
Store Theme Colors:
${colorList || "No colors found — use neutral defaults"}

Top Products:
${productContext || "No products found"}

Based on this, generate a brand analysis. Return ONLY valid JSON:
{
  "brand_summary": "One sentence describing this store's niche and visual style",
  "tone_of_voice": "A short phrase describing the brand's tone of voice (e.g., Bold & direct, Premium & minimalist)",
  "recommended_sections": [
    "Section idea 1 (e.g., Minimalist trust badges with icons matching this store)",
    "Section idea 2",
    "Section idea 3"
  ],
  "css_variables": {
    "primary_color": "#hex",
    "accent_color": "#hex",
    "background_color": "#hex",
    "text_color": "#hex",
    "button_radius": "8px",
    "suggested_font": "Inter"
  },
  "copywriting_tips": ["tip1 for this store type", "tip2", "tip3"]
}`;

  const result = await callGroq(systemPrompt, userPrompt, 1000);
  const jsonMatch = result.match(/\{[\s\S]*\}/);
  const parsed = jsonMatch ? JSON.parse(jsonMatch[0]) : {};

  return {
    success: true,
    data: { themeColors, topProducts, brandAnalysis: parsed },
  };
}
