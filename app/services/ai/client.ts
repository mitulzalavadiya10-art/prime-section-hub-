import fs from "fs";
import path from "path";

export function getEnvVar(name: string): string {
  if (typeof process === "undefined") return "";
  if (process.env[name]) return process.env[name] as string;
  try {
    const envPath = path.join(process.cwd(), ".env");
    if (fs.existsSync(envPath)) {
      const content = fs.readFileSync(envPath, "utf-8");
      const lines = content.split("\n");
      for (const line of lines) {
        const match = line.match(/^\s*([\w.\-]+)\s*=\s*(.*)?\s*$/);
        if (match) {
          const key = match[1];
          let value = match[2] || "";
          if (value.startsWith('"') && value.endsWith('"')) value = value.slice(1, -1);
          else if (value.startsWith("'") && value.endsWith("'")) value = value.slice(1, -1);
          if (key === name) return value.trim();
        }
      }
    }
  } catch (_) {}
  return "";
}

export function getGroqKey() { return getEnvVar("GROQ_API_KEY"); }
export function getGeminiKey() { return getEnvVar("GEMINI_API_KEY"); }

const GROQ_ENDPOINT = "https://api.groq.com/openai/v1/chat/completions";

export async function callGroq(systemPrompt: string, userPrompt: string, maxTokens = 2048): Promise<string> {
  const startTime = Date.now();
  const res = await fetch(GROQ_ENDPOINT, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${getGroqKey()}`,
    },
    body: JSON.stringify({
      model: "llama-3.3-70b-versatile",
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userPrompt },
      ],
      temperature: 0.4,
      max_tokens: maxTokens,
    }),
  });

  const duration = Date.now() - startTime;
  if (!res.ok) {
    const err = await res.text();
    console.error(`[AI-STUDIO] [Groq] Error (status ${res.status}, duration ${duration}ms):`, err);
    throw new Error(`Groq error ${res.status}: ${err}`);
  }

  const data = await res.json();
  const result = data.choices?.[0]?.message?.content ?? "";
  return result;
}

export async function callGeminiText(systemPrompt: string, userPrompt: string): Promise<string> {
  const startTime = Date.now();
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${getGeminiKey()}`;
  const res = await fetch(endpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      contents: [
        {
          role: "user",
          parts: [{ text: userPrompt }]
        }
      ],
      systemInstruction: {
        parts: [{ text: systemPrompt }]
      },
      generationConfig: {
        temperature: 0.3,
        maxOutputTokens: 16384
      }
    })
  });

  const duration = Date.now() - startTime;
  if (!res.ok) {
    const err = await res.text();
    console.error(`[AI-STUDIO] [Gemini Text] Error (status ${res.status}, duration ${duration}ms):`, err);
    throw new Error(`Gemini Text error ${res.status}: ${err}`);
  }

  const data = await res.json();
  const result = data.candidates?.[0]?.content?.parts?.[0]?.text ?? "";
  return result;
}

export async function callGeminiVision(base64Image: string, mimeType: string, prompt: string): Promise<string> {
  const startTime = Date.now();
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${getGeminiKey()}`;
  const res = await fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      contents: [
        {
          parts: [
            { inlineData: { mimeType, data: base64Image } },
            { text: prompt },
          ],
        },
      ],
      generationConfig: { temperature: 0.1, maxOutputTokens: 16384 },
    }),
  });

  const duration = Date.now() - startTime;
  if (!res.ok) {
    const err = await res.text();
    console.error(`[AI-STUDIO] [Gemini Vision] Error (status ${res.status}, duration ${duration}ms):`, err);
    throw new Error(`Gemini Vision error ${res.status}: ${err}`);
  }

  const data = await res.json();
  const result = data.candidates?.[0]?.content?.parts?.[0]?.text ?? "";
  return result;
}

export async function callGroqVision(base64Image: string, mimeType: string, prompt: string): Promise<string> {
  const startTime = Date.now();
  const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${getGroqKey()}`,
    },
    body: JSON.stringify({
      model: "meta-llama/llama-4-scout-17b-16e-instruct",
      messages: [
        {
          role: "user",
          content: [
            { type: "text", text: prompt },
            {
              type: "image_url",
              image_url: {
                url: `data:${mimeType};base64,${base64Image}`,
              },
            },
          ],
        },
      ],
      temperature: 0.2,
      max_tokens: 4096,
    }),
  });

  const duration = Date.now() - startTime;
  if (!res.ok) {
    const err = await res.text();
    console.error(`[AI-STUDIO] [Groq Vision Fallback] Error (status ${res.status}, duration ${duration}ms):`, err);
    throw new Error(`Groq Vision error ${res.status}: ${err}`);
  }

  const data = await res.json();
  const result = data.choices?.[0]?.message?.content ?? "";
  return result;
}

export async function callGroqJSON(systemPrompt: string, userPrompt: string, maxTokens = 2048): Promise<any> {
  const startTime = Date.now();
  const res = await fetch(GROQ_ENDPOINT, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${getGroqKey()}`,
    },
    body: JSON.stringify({
      model: "llama-3.3-70b-versatile",
      messages: [
        { role: "system", content: systemPrompt + "\n\nCRITICAL: Output ONLY valid JSON. No markdown fences, no code blocks, no explanations. Pure JSON only." },
        { role: "user", content: userPrompt },
      ],
      temperature: 0.5,
      max_tokens: maxTokens,
      response_format: { type: "json_object" },
    }),
  });

  const duration = Date.now() - startTime;
  if (!res.ok) {
    const err = await res.text();
    console.error(`[AI-STUDIO] [Groq JSON] Error (${res.status}, ${duration}ms):`, err);
    throw new Error(`Groq JSON error ${res.status}: ${err}`);
  }

  const data = await res.json();
  const text = data.choices?.[0]?.message?.content ?? "{}";
  try {
    return JSON.parse(text);
  } catch (_) {
    const match = text.match(/\{[\s\S]*\}/);
    if (match) {
      try {
        return JSON.parse(match[0]);
      } catch (_) {}
    }
    return {};
  }
}

export async function callGeminiJSON(systemPrompt: string, userPrompt: string): Promise<any> {
  const startTime = Date.now();
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${getGeminiKey()}`;
  const res = await fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      contents: [{ role: "user", parts: [{ text: userPrompt }] }],
      systemInstruction: { parts: [{ text: systemPrompt + "\n\nCRITICAL: Output ONLY valid JSON. No markdown, no explanations." }] },
      generationConfig: {
        temperature: 0.3,
        maxOutputTokens: 4096,
        responseMimeType: "application/json",
      },
    }),
  });

  const duration = Date.now() - startTime;
  if (!res.ok) {
    const err = await res.text();
    console.error(`[AI-STUDIO] [Gemini JSON] Error (${res.status}, ${duration}ms):`, err);
    throw new Error(`Gemini JSON error ${res.status}: ${err}`);
  }

  const data = await res.json();
  const text = data.candidates?.[0]?.content?.parts?.[0]?.text ?? "{}";
  try {
    return JSON.parse(text);
  } catch (_) {
    const match = text.match(/\{[\s\S]*\}/);
    if (match) {
      try {
        return JSON.parse(match[0]);
      } catch (_) {}
    }
    return {};
  }
}

// ─── Shopify Data Fetchers ───

export async function fetchThemeColors(admin: any, shop: string, accessToken: string): Promise<Record<string, string>> {
  try {
    const themeRes = await admin.graphql(
      `query { themes(first: 20) { nodes { id name role } } }`
    );
    const themeJson = await themeRes.json() as any;
    const allThemes: any[] = themeJson?.data?.themes?.nodes || [];
    const mainTheme = allThemes.find((t: any) => t.role === "MAIN") || allThemes[0];
    if (!mainTheme?.id) return {};

    const themeNumericId = mainTheme.id.split("/").pop();

    const assetRes = await fetch(
      `https://${shop}/admin/api/2026-04/themes/${themeNumericId}/assets.json?asset[key]=config/settings_data.json`,
      { headers: { "X-Shopify-Access-Token": accessToken } as Record<string, string> }
    );

    if (!assetRes.ok) return {};
    const assetJson = await assetRes.json() as any;
    const raw = assetJson?.asset?.value;
    if (!raw) return {};

    let settingsData: any = {};
    try {
      settingsData = JSON.parse(raw);
    } catch (_) {
      return {};
    }
    const current = settingsData.current || {};

    const colorKeys = [
      "color_body_text", "color_background_1", "color_background_2",
      "color_button", "color_button_label", "color_secondary_button",
      "colors_solid_button_labels", "colors_accent_1", "colors_accent_2",
      "colors_body", "colors_background_1", "colors_background_2",
      "color_header_bg", "color_link",
    ];

    const extracted: Record<string, string> = {};
    for (const key of colorKeys) {
      if (current[key]) extracted[key] = current[key];
    }

    return extracted;
  } catch (_) {
    return {};
  }
}

export async function fetchTopProducts(admin: any): Promise<any[]> {
  try {
    const res = await admin.graphql(`
      query {
        products(first: 3, sortKey: BEST_SELLING) {
          nodes {
            title
            productType
            tags
            description(truncateAt: 200)
          }
        }
      }
    `);
    const json = await res.json() as any;
    return (json?.data?.products?.nodes || []).map((p: any) => ({
      title: p.title,
      description: p.description,
      tags: p.tags?.join(", "),
      productType: p.productType,
    }));
  } catch (_) {
    return [];
  }
}

export async function fetchProductsDetailed(admin: any): Promise<any[]> {
  try {
    const res = await admin.graphql(`
      query {
        products(first: 5, sortKey: BEST_SELLING) {
          nodes {
            id
            title
            productType
            tags
            description(truncateAt: 400)
            seo { title description }
            priceRangeV2 { minVariantPrice { amount currencyCode } }
          }
        }
      }
    `);
    const json = await res.json() as any;
    return (json?.data?.products?.nodes || []).map((p: any) => ({
      id: p.id,
      title: p.title,
      description: p.description,
      tags: p.tags?.join(", "),
      productType: p.productType,
      seoTitle: p.seo?.title || "",
      seoDescription: p.seo?.description || "",
      price: p.priceRangeV2?.minVariantPrice?.amount || "0",
      currency: p.priceRangeV2?.minVariantPrice?.currencyCode || "USD",
    }));
  } catch (_) {
    return [];
  }
}

export async function fetchStoreInfo(admin: any): Promise<{ name: string; currency: string; productCount: number; shopifyPlan: string }> {
  try {
    const res = await admin.graphql(`
      query {
        shop { name currencyCode plan { displayName } }
        productsCount { count }
      }
    `);
    const json = await res.json() as any;
    return {
      name: json?.data?.shop?.name || "Your Store",
      currency: json?.data?.shop?.currencyCode || "USD",
      productCount: json?.data?.productsCount?.count || 0,
      shopifyPlan: json?.data?.shop?.plan?.displayName || "Basic",
    };
  } catch (_) {
    return { name: "Your Store", currency: "USD", productCount: 0, shopifyPlan: "Basic" };
  }
}
