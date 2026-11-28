import { callGeminiText, callGroq } from "./client";

export async function handleSectionBuilder(prompt: string, style: string) {
  const styleGuide: Record<string, string> = {
    minimal: "Clean white space, subtle borders, light backgrounds (#f8fafc), Inter font, simple hover effects",
    bold: "High contrast, vibrant gradients, bold 800-weight fonts, strong CTAs with gradient backgrounds, animations",
    luxury: "Dark backgrounds (#0a0a0a or #1a1a1a), gold/champagne accents (#c9a96e), serif fonts (Playfair Display), elegant spacing",
    editorial: "Magazine-style layouts, large typography, asymmetric grids, black/white palette with one accent color",
  };

  try {
    const systemPrompt = `You are an expert Shopify theme developer. You write flawless, production-ready Shopify App Block Liquid code that renders perfectly on both desktop and mobile. Your code is always complete, never truncated, and always includes a full {% schema %} block with "target": "section".`;

    const userPrompt = `Create a complete, production-ready Shopify Theme App Block based on this request:
"${prompt}"

STYLE: ${style}
Style guide for this style: ${styleGuide[style] || styleGuide.minimal}

CRITICAL REQUIREMENTS — follow every rule exactly:

1. STRUCTURE:
   - Use semantic HTML5 (section, div, h1-h3, p, button, ul/li, img)
   - Wrap everything in: <div class="sly-wrapper-{{ block.id }}">
   - All CSS classes must be prefixed with "sly-" and scoped to .sly-wrapper-{{ block.id }}

2. CSS:
   - Write all CSS inside a <style> block at the top
   - Scope EVERY rule under .sly-wrapper-{{ block.id }} { ... }
   - Include FULL mobile responsive styles with @media (max-width: 768px) and @media (max-width: 480px)
   - Use CSS custom properties (variables) for colors: var(--sly-primary), var(--sly-bg), etc.
   - Define these variables in .sly-wrapper-{{ block.id }} { --sly-primary: {{ block.settings.primary_color }}; }
   - Add smooth transitions (0.2s–0.4s ease) on interactive elements
   - Ensure text is NEVER too large on mobile (use clamp() or smaller font sizes)
   - Grid/flex layouts must collapse properly on mobile

3. SETTINGS — MUST use {{ block.settings.SETTING_ID }} for ALL configurable values:
   - Text content: heading, subheading, description, button_text, etc.
   - Colors: primary_color, text_color, background_color, button_color, etc.
   - Layout: text_alignment (select: left/center/right), padding_vertical (range)
   - Images: use image_picker type, render with {{ block.settings.image | image_url: width: 1200 | image_tag }}

4. SCHEMA — MUST be complete and valid JSON:
   - Must have a top-level "name" key specifying the name of the section
   - "target": "section" (required for App Blocks)
   - NO "presets" array (not supported for target: section)
   - Do NOT include a top-level "type" key in the schema
   - Every setting MUST have a "default" value
   - Every setting under "settings" MUST have a descriptive "label" key
   - Color settings default must be hex codes (e.g., "#ffffff")
   - Range settings must have min, max, step, unit

5. OUTPUT:
   - Output ONLY the raw Liquid code — no markdown fences, no explanations
   - Code must be complete from first <style> to last {% endschema %}
   - Schema JSON must be valid and parseable`;

    let liquidCode = "";
    try {
      liquidCode = await callGeminiText(systemPrompt, userPrompt);
    } catch (geminiErr: any) {
      // console.warn("Gemini Text failed, falling back to Groq:", geminiErr.message);
      liquidCode = await callGroq(systemPrompt, userPrompt, 3000);
    }

    // Strip markdown fences if present
    liquidCode = liquidCode.trim();
    const fenceMatch = liquidCode.match(/```(?:liquid|html|xml)?\s*([\s\S]*?)```/i);
    if (fenceMatch?.[1]) liquidCode = fenceMatch[1].trim();
    else if (liquidCode.startsWith("```")) {
      liquidCode = liquidCode.replace(/^```[a-zA-Z]*\n?/, "").replace(/\n?```$/, "").trim();
    }

    // Strip DeepSeek R1 thinking tags if present
    liquidCode = liquidCode.replace(/<think>[\s\S]*?<\/think>/gi, "").trim();

    if (!liquidCode.includes("{% schema %}")) {
      return { success: false, error: "AI could not generate a valid section schema. Please try a more specific description." };
    }

    return { success: true, data: { liquidCode, prompt, style } };
  } catch (e: any) {
    return { success: false, error: e.message };
  }
}
