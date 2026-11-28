import { callGeminiJSON, callGroqJSON, fetchProductsDetailed, callGeminiVision, callGroqVision } from "./client";

async function fetchImageAsBase64(url: string): Promise<{ base64: string; mimeType: string } | null> {
  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    const arrayBuffer = await res.arrayBuffer();
    const base64 = Buffer.from(arrayBuffer).toString("base64");
    const mimeType = res.headers.get("content-type") || "image/jpeg";
    return { base64, mimeType };
  } catch (e) {
    console.error("Failed to fetch product image for Vision AI:", e);
    return null;
  }
}

export async function handleProductDesc(admin: any, tone: string, brandPersonality: string, selectedProductId?: string) {
  let products: any[] = [];

  if (selectedProductId && selectedProductId !== "all") {
    try {
      const res = await admin.graphql(`
        query getProduct($id: ID!) {
          product(id: $id) {
            id
            title
            productType
            tags
            description(truncateAt: 400)
            featuredImage {
              url
            }
            seo { title description }
            priceRangeV2 { minVariantPrice { amount currencyCode } }
          }
        }
      `, {
        variables: {
          id: selectedProductId,
        },
      });
      const json = await res.json() as any;
      const p = json?.data?.product;
      if (p) {
        products = [{
          title: p.title,
          description: p.description,
          tags: p.tags?.join(", ") || "",
          productType: p.productType || "",
          imageUrl: p.featuredImage?.url || "",
          seoTitle: p.seo?.title || "",
          seoDescription: p.seo?.description || "",
          price: p.priceRangeV2?.minVariantPrice?.amount || "0",
          currency: p.priceRangeV2?.minVariantPrice?.currencyCode || "USD",
        }];
      }
    } catch (err) {
      console.error("Error fetching single product in handleProductDesc:", err);
    }
  }

  if (products.length === 0) {
    products = await fetchProductsDetailed(admin);
  }

  if (products.length === 0) {
    return { success: false, error: "No products found in your store. Please add products first." };
  }

  const productList = products.map((p, i) =>
    `Product ${i + 1}: ${p.title} | Type: ${p.productType || "N/A"} | Tags: ${p.tags || "N/A"} | Price: ${p.currency}${p.price} | Current description: ${p.description || "None"}`
  ).join("\n");

  let parsed: any = null;
  let hasImage = false;
  let imageBase64Data: { base64: string; mimeType: string } | null = null;

  if (products.length === 1 && products[0].imageUrl) {
    imageBase64Data = await fetchImageAsBase64(products[0].imageUrl);
    if (imageBase64Data) {
      hasImage = true;
    }
  }

  if (hasImage && imageBase64Data) {
    try {
      const systemPrompt = `You are a world-class e-commerce copywriter. Analyze the provided product image and metadata, and generate optimized copywriting. Output valid JSON only.`;
      const userPrompt = `Product details:
Title: ${products[0].title}
Type: ${products[0].productType}
Tags: ${products[0].tags}
Price: ${products[0].currency} ${products[0].price}
Current Description: ${products[0].description}

Tone: ${tone}
Brand personality: ${brandPersonality || "Not specified"}

Please write:
1. Short pitch (Emotional hook, 2 sentences, under 50 words)
2. Long description (AIDA structure: Hook, Key benefits, CTA)
3. 5 benefit bullet points starting with action verbs
4. 5 SEO keywords
5. Urgent/compelling CTA text

Return JSON in this format:
{
  "products": [
    {
      "title": "${products[0].title}",
      "short_description": "string",
      "long_description": "string",
      "bullet_points": ["string", "string", "string", "string", "string"],
      "seo_keywords": ["string", "string", "string", "string", "string"],
      "cta_text": "string"
    }
  ]
}`;
      const visionResultText = await callGeminiVision(imageBase64Data.base64, imageBase64Data.mimeType, `${systemPrompt}\n\n${userPrompt}`);
      try {
        parsed = JSON.parse(visionResultText);
      } catch (_) {
        const match = visionResultText.match(/\{[\s\S]*\}/);
        if (match) {
          try {
            parsed = JSON.parse(match[0]);
          } catch (_) {
            parsed = null;
          }
        }
      }
    } catch (err) {
    }
  }

  // Fallback to text LLM if vision failed or was not triggered
  if (!parsed) {
    try {
      parsed = await callGeminiJSON(
        `You are a world-class e-commerce copywriter. Write benefit-focused, conversion-optimized product descriptions that make customers want to buy immediately. Output valid JSON only.`,
        `Products to describe:
${productList}

Tone: ${tone}
Brand personality: ${brandPersonality || "Not specified — infer from product type"}

For each product, write compelling copy. Use the 80/20 rule: 80% benefits, 20% features.

Return JSON:
{
  "products": [
    {
      "title": "string",
      "short_description": "string (2 punchy sentences, benefit-focused, under 50 words)",
      "long_description": "string (3 paragraphs: Hook that connects emotionally | Key features as benefits | CTA that creates urgency)",
      "bullet_points": ["string (5 benefit bullets, start each with action verb)"],
      "seo_keywords": ["keyword1", "keyword2", "keyword3", "keyword4", "keyword5"],
      "cta_text": "string (compelling call-to-action button text)"
    }
  ]
}`
      );
    } catch (_) {
      parsed = await callGroqJSON(
        `You are a world-class e-commerce copywriter. Write benefit-focused product descriptions. Output valid JSON only.`,
        `Products: ${productList}\nTone: ${tone}\n\nReturn JSON: { "products": [{ "title": "...", "short_description": "...", "long_description": "...", "bullet_points": ["..."], "seo_keywords": ["..."], "cta_text": "..." }] }`,
        2000
      );
    }
  }

  if (parsed && parsed.products && Array.isArray(parsed.products)) {
    parsed.products.forEach((prodDesc: any, idx: number) => {
      const matchedProduct = products[idx] || products.find(p => p.title?.toLowerCase() === prodDesc.title?.toLowerCase());
      if (matchedProduct) {
        prodDesc.id = matchedProduct.id || selectedProductId;
      } else if (selectedProductId && selectedProductId !== "all") {
        prodDesc.id = selectedProductId;
      }
    });
  }

  return { success: true, data: { productDescriptions: parsed, fetchedProducts: products } };
}

export async function handleInjectProductDesc(admin: any, productId: string, descriptionHtml: string, tags?: string[]) {
  try {
    // Fetch existing tags first to perform an append operation
    let existingTags: string[] = [];
    try {
      const getRes = await admin.graphql(`
        query getProductTags($id: ID!) {
          product(id: $id) {
            tags
          }
        }
      `, {
        variables: { id: productId }
      });
      const getJson = await getRes.json() as any;
      if (getJson?.data?.product?.tags) {
        existingTags = getJson.data.product.tags;

      }
    } catch (err) {
      console.error("[SHOP-TAGS] Error fetching existing tags:", err);
    }

    const mergedTags = Array.from(new Set([...existingTags, ...(tags || [])]));


    const input: any = {
      id: productId,
      descriptionHtml: descriptionHtml
    };
    if (tags && tags.length > 0) {
      input.tags = mergedTags;
    }

    const res = await admin.graphql(`
      mutation productUpdate($input: ProductInput!) {
        productUpdate(input: $input) {
          product {
            id
            descriptionHtml
            tags
          }
          userErrors {
            field
            message
          }
        }
      }
    `, {
      variables: {
        input: input
      }
    });

    const json = await res.json() as any;

    const errors = json?.data?.productUpdate?.userErrors;
    if (errors && errors.length > 0) {
      return { success: false, error: errors[0].message };
    }

    return { success: true, message: "Product description and tags successfully updated in Shopify!" };
  } catch (err: any) {
    console.error("Error updating product description in Shopify:", err);
    return { success: false, error: err.message || "Failed to update product description in Shopify." };
  }
}
