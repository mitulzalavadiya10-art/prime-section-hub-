import { callGroq } from "./client";
import db from "../../db.server";

export async function handleCopyAi(shop: string, context: string, copyType: string) {
  try {
    const systemPrompt = `You are a world-class e-commerce copywriter who creates high-converting, persuasive copy for Shopify stores.`;
    const userPrompt = `Generate ${copyType} copy variations for:
Store context: ${context}

Return ONLY valid JSON:
{
  "variations": [
    { "text": "...", "tone": "bold" },
    { "text": "...", "tone": "friendly" },
    { "text": "...", "tone": "luxury" }
  ]
}`;

    const result = await callGroq(systemPrompt, userPrompt, 600);
    const jsonMatch = result.match(/\{[\s\S]*\}/);
    const parsed = jsonMatch ? JSON.parse(jsonMatch[0]) : { variations: [] };

    if (parsed.variations && Array.isArray(parsed.variations)) {
      for (const v of parsed.variations) {
        if (v.text && v.tone) {
          await (db as any).generatedCopy.create({
            data: {
              shop,
              context,
              copyType,
              tone: v.tone,
              text: v.text,
            },
          });
        }
      }
    }

    return { success: true, data: parsed };
  } catch (e: any) {
    return { success: false, error: e.message };
  }
}
