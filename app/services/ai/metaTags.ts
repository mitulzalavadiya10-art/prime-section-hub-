import { callGroqJSON, fetchTopProducts } from "./client";

export async function handleMetaTags(admin: any, shop: string, pageType: string, selectedProduct: string, focusKeyword: string) {
  const topProducts = await fetchTopProducts(admin);
  const shopName = shop.replace(".myshopify.com", "").replace(/-/g, " ");

  let productContext = selectedProduct;
  if (selectedProduct && selectedProduct.startsWith("gid://shopify/Product/")) {
    try {
      const res = await admin.graphql(`
        query getProduct($id: ID!) {
          product(id: $id) {
            id
            title
            productType
            tags
            description(truncateAt: 400)
          }
        }
      `, {
        variables: {
          id: selectedProduct,
        },
      });
      const json = await res.json() as any;
      const p = json?.data?.product;
      if (p) {
        productContext = `Product Title: ${p.title} | Type: ${p.productType || "N/A"} | Tags: ${p.tags?.join(", ") || "N/A"} | Description: ${p.description || "N/A"}`;
      }
    } catch (err) {
      console.error("Error fetching product details in handleMetaTags:", err);
    }
  } else if (!selectedProduct) {
    productContext = topProducts.length > 0 ? `${topProducts[0].title}: ${topProducts[0].description}` : "";
  }

  const parsed = await callGroqJSON(
    `You are a senior SEO specialist for Shopify e-commerce stores. Write meta tags that rank on Google and drive high click-through rates. Follow 2025 best practices. Output valid JSON only.`,
    `Store name: ${shopName}
Page type: ${pageType}
Product/page context: ${productContext || "General store page"}
Focus keyword: ${focusKeyword || "Infer from context"}

RULES: Meta title max 60 characters. Meta description max 160 characters. Front-load keywords. Include brand name in title. Write descriptions as mini-ads with clear value propositions.

Return JSON:
{
  "meta_title": "string (max 60 chars, include keyword + brand)",
  "meta_description": "string (max 160 chars, compelling with CTA)",
  "og_title": "string (Open Graph title, can be slightly longer)",
  "og_description": "string (Open Graph description)",
  "twitter_title": "string",
  "twitter_description": "string",
  "focus_keyword": "string",
  "secondary_keywords": ["kw1", "kw2", "kw3"],
  "serp_preview": {
    "title": "string (what Google would show)",
    "url": "yourdomain.com/path",
    "description": "string (what Google would show)"
  },
  "character_counts": {
    "title": 0,
    "description": 0
  },
  "improvement_tips": ["tip1", "tip2", "tip3"],
  "html_snippet": "string (ready-to-copy HTML meta tags)"
}`,
    1200
  );

  return { success: true, data: { metaTags: parsed, shopName } };
}

export async function handleInjectSeoTags(admin: any, productId: string, title: string, description: string, tags?: string[]) {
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
      console.error("[SEO-TAGS] Error fetching existing tags:", err);
    }

    const mergedTags = Array.from(new Set([...existingTags, ...(tags || [])]));


    const input: any = {
      id: productId,
      seo: {
        title: title,
        description: description
      }
    };
    if (tags && tags.length > 0) {
      input.tags = mergedTags;
    }

    const res = await admin.graphql(`
      mutation productUpdate($input: ProductInput!) {
        productUpdate(input: $input) {
          product {
            id
            seo {
              title
              description
            }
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
    return { success: true, message: "SEO Meta Tags and Tags successfully updated in Shopify!" };
  } catch (err: any) {
    console.error("Error updating SEO meta tags in Shopify:", err);
    return { success: false, error: err.message || "Failed to update SEO tags in Shopify." };
  }
}
