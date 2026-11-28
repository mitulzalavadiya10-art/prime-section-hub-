import type { ActionFunctionArgs } from "react-router";
import { authenticate, apiVersion } from "../shopify.server";
import { getShopPlan, planCanAccess } from "../subscription.server";

// Import modular AI handlers
import { handleBrandScan } from "../services/ai/brandScanner";
import { handleSectionBuilder } from "../services/ai/sectionBuilder";
import { handleVisionAi } from "../services/ai/visionAi";
import { handleCopyAi } from "../services/ai/copyAi";
import { handleSectionRecommender } from "../services/ai/sectionRecommender";
import { handleColorPalette } from "../services/ai/colorPalette";
import { handleFaqGenerator } from "../services/ai/faqGenerator";
import { handleProductDesc, handleInjectProductDesc } from "../services/ai/productDesc";
import { handleMetaTags, handleInjectSeoTags } from "../services/ai/metaTags";
import { handleStoreAudit } from "../services/ai/storeAudit";
import { handlePushNotifications } from "../services/ai/pushNotifications";

// Simple in-memory rate limiter per shop (max 20 requests per 60 seconds)
const rateLimitMap = new Map<string, number[]>();

function isRateLimited(shop: string, limit = 20, windowMs = 60000): boolean {
  const now = Date.now();
  // Sweep stale entries periodically if map grows large
  if (rateLimitMap.size > 200) {
    for (const [s, ts] of rateLimitMap.entries()) {
      if (!ts.some(t => now - t < windowMs)) {
        rateLimitMap.delete(s);
      }
    }
  }

  const timestamps = rateLimitMap.get(shop) || [];
  const validTimestamps = timestamps.filter((t) => now - t < windowMs);
  if (validTimestamps.length >= limit) {
    rateLimitMap.set(shop, validTimestamps);
    return true;
  }
  validTimestamps.push(now);
  rateLimitMap.set(shop, validTimestamps);
  return false;
}

export const action = async ({ request }: ActionFunctionArgs) => {
  try {
    const { admin, session } = await authenticate.admin(request);
    const shop = session.shop;

    if (isRateLimited(shop)) {
      return Response.json(
        { success: false, error: "Rate limit exceeded. Please wait a minute before making more AI requests." },
        { status: 429 }
      );
    }

    const accessToken = session.accessToken as string;
    const formData = await request.formData();
    const actionType = formData.get("actionType") as string;

    // Plan check for expensive AI features (Growth+ required for text-to-liquid and vision-ai)
    if (actionType === "generate_liquid" || actionType === "image_to_layout") {
      const shopPlan = await getShopPlan(shop);
      if (!planCanAccess(shopPlan, "growth")) {
        return Response.json(
          { success: false, error: "AI Section Generator and Vision AI require a Growth or All Access plan." },
          { status: 403 }
        );
      }
    }


    // ─── 1. AI Brand Scan ───
    if (actionType === "brand_scan") {
      return await handleBrandScan(admin, shop, accessToken);
    }

    // ─── 2. Text-to-Liquid ───
    if (actionType === "generate_liquid") {
      const prompt = formData.get("prompt") as string;
      const style = (formData.get("style") as string) || "minimal";
      return await handleSectionBuilder(prompt, style);
    }

    // ─── 3. Inject Liquid into Active Theme via Shopify Theme Assets API ───
    if (actionType === "inject_liquid") {
      let liquidCode = formData.get("liquidCode") as string;

      liquidCode = liquidCode.trim();
      const liquidFenceMatch = liquidCode.match(/```(?:liquid|html|xml|json)?\s*([\s\S]*?)```/i);
      if (liquidFenceMatch && liquidFenceMatch[1]) {
        liquidCode = liquidFenceMatch[1].trim();
      } else if (liquidCode.startsWith("```")) {
        liquidCode = liquidCode.replace(/^```[a-zA-Z]*\n?/, "");
        liquidCode = liquidCode.replace(/\n?```$/, "");
        liquidCode = liquidCode.trim();
      }

      const existingSectionName = formData.get("sectionName") as string;
      const shortId = Date.now().toString().slice(-4);

      let blockName = "ai-custom-section";
      const schemaMatch = liquidCode.match(/{%\s*schema\s*%}([\s\S]*?){%\s*endschema\s*%}/);
      if (!schemaMatch || !schemaMatch[1]) {
        return {
          success: false,
          error: "Failed to inject: The Liquid code is missing a valid {% schema %} ... {% endschema %} block, which is required for Shopify theme sections."
        };
      }

      try {
        const schemaJson = JSON.parse(schemaMatch[1].trim());

        if (!schemaJson.name) {
          schemaJson.name = existingSectionName
            ? existingSectionName.replace(".liquid", "").replace(/[^a-zA-Z0-9\s-]/g, "")
            : "AI Custom Section";
        }

        if (schemaJson.name) {
          let originalName = schemaJson.name;
          if (!existingSectionName && !originalName.includes("(AI-")) {
            const baseName = originalName.slice(0, 14).trim();
            schemaJson.name = `${baseName} (AI-${shortId})`;
          } else {
            schemaJson.name = schemaJson.name.slice(0, 25).trim();
          }
          originalName = schemaJson.name;
          blockName = originalName.toLowerCase().replace(/[^a-z0-9]+/g, "-");
        }

        if (schemaJson.settings && Array.isArray(schemaJson.settings)) {
          for (const setting of schemaJson.settings) {
            if (setting && typeof setting === "object" && !setting.label) {
              setting.label = setting.id
                ? setting.id.split("_").map((w: string) => w.charAt(0).toUpperCase() + w.slice(1)).join(" ")
                : "Setting";
            }
          }
        }

        // Clean up theme-app-extension schema options for native section injection
        delete schemaJson.target;
        delete schemaJson.available_if;

        const newSchemaBlock = `{% schema %}\n${JSON.stringify(schemaJson, null, 2)}\n{% endschema %}`;
        liquidCode = liquidCode.replace(/{%\s*schema\s*%}[\s\S]*?{%\s*endschema\s*%}/, newSchemaBlock);
      } catch (err: any) {
        return {
          success: false,
          error: `Failed to inject: The schema JSON is invalid: ${err.message}. Please check the schema syntax.`
        };
      }

      const sectionFilename = existingSectionName || `prime-section-hub-ai-${blockName}-${Date.now()}`;
      const finalFilename = sectionFilename.endsWith(".liquid") ? sectionFilename : `${sectionFilename}.liquid`;
      // Sections live under sections/ in the theme, not blocks/
      const assetKey = `sections/${finalFilename}`;

      // ── Fetch the active (MAIN) theme id via GraphQL ──
      let themeNumericId: string | null = null;
      try {
        const themeRes = await admin.graphql(
          `query { themes(first: 10, roles: [MAIN]) { nodes { id role } } }`
        );
        const themeJson = await themeRes.json() as any;
        const allThemes: any[] = themeJson?.data?.themes?.nodes || [];
        const mainTheme = allThemes.find((t: any) => t.role === "MAIN") || allThemes[0];
        if (mainTheme?.id) {
          themeNumericId = mainTheme.id.split("/").pop();
        }
      } catch (themeErr: any) {
        console.error("[inject_liquid] Failed to fetch themes:", themeErr);
      }

      if (!themeNumericId) {
        return { success: false, error: "Could not find an active theme to inject the section into. Please make sure your store has an active theme." };
      }

      // ── Push the .liquid file to the active theme via Admin REST ──
      const uploadRes = await fetch(
        `https://${shop}/admin/api/${apiVersion}/themes/${themeNumericId}/assets.json`,
        {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
            "X-Shopify-Access-Token": accessToken,
          },
          body: JSON.stringify({
            asset: {
              key: assetKey,
              value: liquidCode,
            },
          }),
        }
      );

      if (!uploadRes.ok) {
        const errText = await uploadRes.text();
        console.error(`[inject_liquid] Theme asset upload failed (${uploadRes.status}):`, errText);
        return {
          success: false,
          error: `Failed to inject section into theme: ${uploadRes.status} — ${errText.slice(0, 200)}`,
        };
      }

      return {
        success: true,
        data: {
          sectionName: finalFilename,
          message: `Section "${finalFilename}" injected directly into your active theme! Open the Theme Editor → Customize, click 'Add section', and look for it under the Sections list.`,
        },
      };
    }

    // ─── 4. Vision AI ───
    if (actionType === "image_to_layout") {
      const imageData = formData.get("imageData") as string;
      const mimeType = (formData.get("mimeType") as string) || "image/png";
      const userDescription = (formData.get("userDescription") as string) || "";
      return await handleVisionAi(imageData, mimeType, userDescription);
    }

    // ─── 5. Copy AI ───
    if (actionType === "generate_copy") {
      const context = formData.get("context") as string;
      const copyType = (formData.get("copyType") as string) || "headline";
      return await handleCopyAi(shop, context, copyType);
    }

    // ─── 6. AI Section Recommender ───
    if (actionType === "recommend_sections") {
      const installedSections = (formData.get("installedSections") as string) || "";
      return await handleSectionRecommender(admin, installedSections);
    }

    // ─── 8. AI Color Palette Generator ───
    if (actionType === "generate_color_palette") {
      const mood = (formData.get("mood") as string) || "modern and clean";
      const storeType = (formData.get("storeType") as string) || "fashion";
      const harmony = (formData.get("harmony") as string) || "complementary";
      return await handleColorPalette(admin, shop, accessToken, mood, storeType, harmony);
    }

    // ─── 9. AI FAQ Generator ───
    if (actionType === "generate_faq") {
      const userInput = (formData.get("userInput") as string) || "";
      const tone = (formData.get("tone") as string) || "friendly";
      const faqCount = parseInt((formData.get("faqCount") as string) || "8");
      return await handleFaqGenerator(admin, userInput, tone, faqCount);
    }

    // ─── 10. AI Product Description Writer ───
    if (actionType === "generate_product_descriptions") {
      const tone = (formData.get("tone") as string) || "professional";
      const brandPersonality = (formData.get("brandPersonality") as string) || "";
      const selectedProductId = (formData.get("selectedProductId") as string) || "";
      return await handleProductDesc(admin, tone, brandPersonality, selectedProductId);
    }

    // ─── 10b. Inject AI Product Description into Shopify ───
    if (actionType === "inject_product_description") {
      const productId = formData.get("productId") as string;
      const descriptionHtml = formData.get("descriptionHtml") as string;
      const tagsRaw = formData.get("tags") as string;
      const tags = tagsRaw ? tagsRaw.split(",").map(t => t.trim()).filter(Boolean) : undefined;
      return await handleInjectProductDesc(admin, productId, descriptionHtml, tags);
    }

    // ─── 11. AI Meta Tags Writer ───
    if (actionType === "generate_meta_tags") {
      const pageType = (formData.get("pageType") as string) || "product";
      const selectedProduct = (formData.get("selectedProduct") as string) || "";
      const focusKeyword = (formData.get("focusKeyword") as string) || "";
      return await handleMetaTags(admin, shop, pageType, selectedProduct, focusKeyword);
    }

    // ─── 11b. Inject AI Meta Tags into Shopify ───
    if (actionType === "inject_seo_tags") {
      const productId = formData.get("productId") as string;
      const title = formData.get("title") as string;
      const description = formData.get("description") as string;
      const tagsRaw = formData.get("tags") as string;
      const tags = tagsRaw ? tagsRaw.split(",").map(t => t.trim()).filter(Boolean) : undefined;
      return await handleInjectSeoTags(admin, productId, title, description, tags);
    }

    // ─── 12. AI Store Audit ───
    if (actionType === "store_audit") {
      const installedSections = (formData.get("installedSections") as string) || "None";
      const appPlan = (formData.get("appPlan") as string) || "free";
      return await handleStoreAudit(admin, shop, accessToken, installedSections, appPlan);
    }

    // ─── 13. AI Push Notification Copy ───
    if (actionType === "generate_push_notifications") {
      const campaignType = (formData.get("campaignType") as string) || "flash_sale";
      const productName = (formData.get("productName") as string) || "";
      const discount = (formData.get("discount") as string) || "";
      const tone = (formData.get("tone") as string) || "urgent";
      return await handlePushNotifications(admin, campaignType, productName, discount, tone);
    }

    // ─── 14. Secure Chatbot Proxy ───
    if (actionType === "chatbot") {
      const messagesRaw = formData.get("messages") as string;
      const messages = JSON.parse(messagesRaw || "[]");
      
      const { getGroqKey } = await import("../services/ai/client");
      const apiKey = getGroqKey();
      
      if (!apiKey) {
        return { success: false, error: "Server AI API key is missing." };
      }
      
      const groqRes = await fetch("https://api.groq.com/openai/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model: "llama-3.1-8b-instant",
          messages,
          temperature: 0.7,
          max_tokens: 1024,
        }),
      });
      
      if (!groqRes.ok) {
        const errorText = await groqRes.text();
        console.error("Groq Chatbot proxy error:", errorText);
        return { success: false, error: `Groq error: ${groqRes.status}` };
      }
      
      const data = await groqRes.json();
      const reply = data.choices?.[0]?.message?.content ?? "";
      return { success: true, reply };
    }

    return { success: false, error: "Unknown action type" };
  } catch (err: any) {
    console.error("[API-AI] Action failed:", err);
    return { success: false, error: err.message || "AI Action execution failed" };
  }
};
