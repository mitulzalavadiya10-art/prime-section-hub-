import { callGroqJSON, fetchThemeColors } from "./client";

export async function handleColorPalette(admin: any, shop: string, accessToken: string, mood: string, storeType: string, harmony: string) {
  const themeColors = await fetchThemeColors(admin, shop, accessToken);
  const colorList = Object.entries(themeColors).map(([k, v]) => `${k}: ${v}`).join(", ") || "No existing colors detected";

  const parsed = await callGroqJSON(
    `You are a senior UI/UX designer specializing in e-commerce color systems. Create harmonious, accessible color palettes using HSL color theory. Output valid JSON only.`,
    `Existing theme colors: ${colorList}
Brand mood: ${mood}
Store type: ${storeType}
Color harmony type: ${harmony} (complementary=opposite colors for high contrast CTAs, analogous=adjacent colors for cohesive feel, triadic=three equidistant colors for vibrancy)

Create a complete 10-color e-commerce palette. Use HSL values for web accuracy.

Return JSON:
{
  "palette_name": "string (creative name for this palette)",
  "mood_description": "string",
  "harmony_type": "${harmony}",
  "colors": {
    "primary": { "hex": "#xxxxxx", "hsl": "hsl(H, S%, L%)", "usage": "Main brand color, headers, key UI" },
    "secondary": { "hex": "#xxxxxx", "hsl": "hsl(H, S%, L%)", "usage": "Supporting color, subheadings" },
    "accent": { "hex": "#xxxxxx", "hsl": "hsl(H, S%, L%)", "usage": "Highlights, icons, badges" },
    "cta": { "hex": "#xxxxxx", "hsl": "hsl(H, S%, L%)", "usage": "Buy buttons, primary CTAs — high contrast" },
    "background": { "hex": "#xxxxxx", "hsl": "hsl(H, S%, L%)", "usage": "Page background" },
    "surface": { "hex": "#xxxxxx", "hsl": "hsl(H, S%, L%)", "usage": "Card backgrounds, modals" },
    "text_primary": { "hex": "#xxxxxx", "hsl": "hsl(H, S%, L%)", "usage": "Body text, main content" },
    "text_muted": { "hex": "#xxxxxx", "hsl": "hsl(H, S%, L%)", "usage": "Captions, secondary text" },
    "border": { "hex": "#xxxxxx", "hsl": "hsl(H, S%, L%)", "usage": "Dividers, card borders" },
    "success": { "hex": "#xxxxxx", "hsl": "hsl(H, S%, L%)", "usage": "In stock, success messages" }
  },
  "css_variables": "string of CSS custom property declarations (--color-primary: #xxx; etc)",
  "accessibility_note": "string about WCAG contrast ratios",
  "design_tips": ["tip1", "tip2", "tip3"]
}`,
    1400
  );

  return { success: true, data: { palette: parsed, existingColors: themeColors } };
}
