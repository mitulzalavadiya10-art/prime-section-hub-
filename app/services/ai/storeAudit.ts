import { callGeminiJSON, callGroqJSON, fetchThemeColors, fetchStoreInfo, fetchTopProducts } from "./client";

export async function handleStoreAudit(admin: any, shop: string, accessToken: string, installedSections: string, appPlan: string) {
  const [topProducts, themeColors, storeInfo] = await Promise.all([
    fetchTopProducts(admin),
    fetchThemeColors(admin, shop, accessToken),
    fetchStoreInfo(admin),
  ]);

  const productContext = topProducts.map(p => `${p.title} (${p.productType})`).join(", ");
  const colorSummary = Object.keys(themeColors).length > 0 ? `${Object.keys(themeColors).length} colors detected` : "No custom colors";

  let parsed: any;
  try {
    parsed = await callGeminiJSON(
      `You are a senior Shopify conversion rate optimization (CRO) consultant with 10+ years experience. Provide detailed, actionable store audits using the PIE framework (Potential, Importance, Ease). Be specific and data-driven. Output valid JSON only.`,
      `STORE DATA:
Store name: ${storeInfo.name}
Shopify plan: ${storeInfo.shopifyPlan}
Total products: ${storeInfo.productCount}
Currency: ${storeInfo.currency}
App plan: ${appPlan}
Installed sections: ${installedSections}
Top products: ${productContext || "No products"}
Theme: ${colorSummary}

Analyze this store across 5 CRO categories and return a detailed audit with scores and action items.

Return JSON:
{
  "overall_score": 0,
  "grade": "A|B|C|D|F",
  "estimated_revenue_impact": "string (e.g. +15-25% revenue potential)",
  "summary": "string (2-3 sentences executive summary)",
  "categories": [
    {
      "name": "Trust & Social Proof",
      "icon": "️",
      "score": 0,
      "wins": ["string"],
      "issues": ["string"],
      "pie_score": 0
    },
    {
      "name": "Mobile UX & Speed",
      "icon": "",
      "score": 0,
      "wins": ["string"],
      "issues": ["string"],
      "pie_score": 0
    },
    {
      "name": "Revenue Maximization",
      "icon": "",
      "score": 0,
      "wins": ["string"],
      "issues": ["string"],
      "pie_score": 0
    },
    {
      "name": "Content & SEO",
      "icon": "",
      "score": 0,
      "wins": ["string"],
      "issues": ["string"],
      "pie_score": 0
    },
    {
      "name": "Conversion Sections",
      "icon": "",
      "score": 0,
      "wins": ["string"],
      "issues": ["string"],
      "pie_score": 0
    }
  ],
  "critical_actions": [
    {
      "action": "string (specific actionable recommendation)",
      "impact": "high|medium|low",
      "effort": "easy|medium|hard",
      "category": "string"
    }
  ],
  "quick_wins": ["string (5 quick wins implementable in minutes)"],
  "strengths": ["string (what the store is doing well)"]
}`
    );
  } catch (_) {
    parsed = await callGroqJSON(
      `You are a senior Shopify CRO consultant. Audit this store and return a detailed JSON report.`,
      `Store: ${storeInfo.name} | Products: ${storeInfo.productCount} | Sections: ${installedSections}. Return JSON with overall_score(0-100), grade, estimated_revenue_impact, summary, categories(5 with name/icon/score/wins/issues/pie_score), critical_actions, quick_wins, strengths`,
      2000
    );
  }

  return { success: true, data: { audit: parsed, storeInfo, topProducts } };
}
