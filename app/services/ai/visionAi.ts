import { callGeminiVision, callGroqVision } from "./client";
import fs from "fs";
import path from "path";

export async function handleVisionAi(imageData: string, mimeType: string, userDescription: string) {
  try {
    let prompt = `You are an expert Shopify theme developer. Analyze this webpage/UI screenshot and generate a COMPLETE, production-ready Shopify Theme App Block Liquid file that replicates the design.`;

    if (userDescription.trim()) {
      prompt += `\n\nADDITIONAL USER REQUEST / STYLE MODIFICATIONS:
"${userDescription}"
Make sure to incorporate these specific instructions while generating the Liquid block code.`;
    }

    prompt += `\n\nSTRICT RULES:

1. COMPLETE OUTPUT: Output the full file from <style> to {% endschema %}. NEVER truncate. The schema JSON must be complete and valid.

2. CSS SCOPING & RESPONSIVENESS:
   - Wrap everything in <div class="sly-wrapper-{{ block.id }}">
   - Prefix ALL CSS classes with "sly-" 
   - Scope ALL CSS under .sly-wrapper-{{ block.id }} { ... }
   - MUST include @media (max-width: 768px) and @media (max-width: 480px) breakpoints
   - Use flexbox/grid that collapses properly on mobile
   - Font sizes must be readable on mobile (use clamp() or responsive values)

3. SETTINGS — make EVERY visual element configurable:
   - All text → "text" or "textarea" type settings with exact screenshot text as default
   - All colors → "color" type settings with exact hex defaults from the screenshot
   - Images → "image_picker" type settings
   - Spacing → "range" type settings for padding/margin
   - Alignment → "select" type with options ["left","center","right"]
   - Access via {{ block.settings.SETTING_ID }} ONLY (never section.settings)

4. INLINE SVG ICONS: If icons exist in the screenshot, write actual SVG code inline — do NOT use empty image_pickers for icons.

5. DEFAULTS: Every single schema setting MUST have a "default" value matching the screenshot exactly — so the section looks identical when first added.

6. SCHEMA:
   - Must have a top-level "name" key
   - "target": "section" (required)
   - NO "presets" array
   - Do NOT include a top-level "type" key in the schema
   - All settings must have a "label" key
   - All settings must have defaults
   - Schema JSON must be perfectly valid

7. OUTPUT FORMAT: Raw Liquid code ONLY — no markdown, no explanations, no fences.`;

    let liquidCode = "";
    try {
      liquidCode = await callGeminiVision(imageData, mimeType, prompt);
    } catch (geminiErr: any) {
      // console.warn("Gemini 2.5 Pro Vision failed, falling back to Groq Vision:", geminiErr.message);
      liquidCode = await callGroqVision(imageData, mimeType, prompt);
    }

    // console.log(`[AI-STUDIO] [Vision AI] Raw API Response length: ${liquidCode.length} characters.`);

    // Write raw output to file for debugging
    try {
      const scratchDir = path.join(process.cwd(), "scratch");
      if (!fs.existsSync(scratchDir)) {
        fs.mkdirSync(scratchDir, { recursive: true });
      }
      fs.writeFileSync(path.join(scratchDir, "vision_response_raw.txt"), liquidCode, "utf-8");
    } catch (err: any) {
      console.error("Failed to write debug file:", err.message);
    }

    // Robust fence cleaning: strip any lines that start with markdown fences (```)
    let cleanCode = liquidCode.trim();
    cleanCode = cleanCode
      .split("\n")
      .filter(line => !line.trim().startsWith("```"))
      .join("\n")
      .trim();

    if (!cleanCode.includes("{% schema %}") || !cleanCode.includes("{% endschema %}")) {
      console.error("[AI-STUDIO] [Vision AI] Validation failed: Response is missing schema tags!");
      try {
        fs.writeFileSync(path.join(process.cwd(), "scratch", "vision_response_failed_clean.txt"), cleanCode, "utf-8");
      } catch (_) {}
      return { success: false, error: "The AI did not generate a valid Shopify section schema. Please try again with a clearer screenshot." };
    }

    return { success: true, data: { liquidCode: cleanCode } };
  } catch (e: any) {
    return { success: false, error: `Vision AI error: ${e.message}` };
  }
}
