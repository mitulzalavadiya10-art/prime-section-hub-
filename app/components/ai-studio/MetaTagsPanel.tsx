import React from "react";
import { useFetcher } from "react-router";
import { useTranslation } from "react-i18next";

interface MetaTagsPanelProps {
  metaTagsResult: any;
  isLoading: boolean;
  runMetaTags: () => void;
  metaPageType: string;
  setMetaPageType: (v: string) => void;
  metaFocusKeyword: string;
  setMetaFocusKeyword: (v: string) => void;
  metaSelectedProduct: string;
  setMetaSelectedProduct: (v: string) => void;
  showToast: (msg: string, type?: "success" | "error") => void;
  storeProducts?: any[];
}

export function MetaTagsPanel({
  metaTagsResult,
  isLoading,
  runMetaTags,
  metaPageType,
  setMetaPageType,
  metaFocusKeyword,
  setMetaFocusKeyword,
  metaSelectedProduct,
  setMetaSelectedProduct,
  showToast,
  storeProducts = [],
}: MetaTagsPanelProps) {
  const { t } = useTranslation();
  const injectFetcher = useFetcher<any>();
  const [selectedTags, setSelectedTags] = React.useState<Record<string, boolean>>({});
  const [customTags, setCustomTags] = React.useState<string>("");
  const [searchQuery, setSearchQuery] = React.useState("");
  const [selectedCategory, setSelectedCategory] = React.useState("All");
  const [currentPage, setCurrentPage] = React.useState(1);
  const ITEMS_PER_PAGE = 8;

  React.useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, selectedCategory]);

  const categories = React.useMemo(() => {
    const types = new Set(storeProducts.map((p: any) => p.productType).filter(Boolean));
    return ["All", ...Array.from(types)];
  }, [storeProducts]);

  const filteredProducts = React.useMemo(() => {
    return storeProducts.filter((p: any) => {
      const matchesSearch = p.title.toLowerCase().includes(searchQuery.toLowerCase());
      const matchesCategory = selectedCategory === "All" || p.productType === selectedCategory;
      return matchesSearch && matchesCategory;
    });
  }, [storeProducts, searchQuery, selectedCategory]);

  const totalPages = Math.ceil(filteredProducts.length / ITEMS_PER_PAGE);

  const paginatedProducts = React.useMemo(() => {
    const startIndex = (currentPage - 1) * ITEMS_PER_PAGE;
    return filteredProducts.slice(startIndex, startIndex + ITEMS_PER_PAGE);
  }, [filteredProducts, currentPage]);

  const isTagSelected = (tag: string) => {
    return selectedTags[tag] !== false; // defaults to true
  };

  const toggleTag = (tag: string) => {
    setSelectedTags(prev => ({
      ...prev,
      [tag]: prev[tag] === false
    }));
  };

  React.useEffect(() => {
    if (injectFetcher.data) {
      if (injectFetcher.data.success) {
        showToast(injectFetcher.data.message || t("toasts.seo_synced"), "success");
      } else if (injectFetcher.data.error) {
        showToast(injectFetcher.data.error, "error");
      }
    }
  }, [injectFetcher.data, showToast, t]);

  return (
    <div className="ai-panel">
      <div className="ai-panel-header">
        <div className="ai-panel-icon">🏷️</div>
        <div>
          <div className="ai-panel-title">{t("ai_studio.meta_tags_title")}</div>
          <div className="ai-panel-desc">
            {t("ai_studio.meta_tags_desc")}
          </div>
        </div>
      </div>

      {/* How to use Guide */}
      <div className="ai-guide-card" style={{ marginBottom: "20px" }}>
        <div className="ai-guide-title"> 📖 {t("ai_studio.how_to_meta_tags")}</div>
        <div className="ai-guide-steps">
          <div className="ai-guide-step">
            <span>1.</span>
            <span>{t("ai_studio.meta_step1_prefix")} <strong>{t("ai_studio.page_type_label")}</strong> {t("ai_studio.meta_step1_suffix")}</span>
          </div>
          <div className="ai-guide-step">
            <span>2.</span>
            <span>{t("ai_studio.meta_step2_prefix")} <strong>{t("ai_studio.focus_keyword_label")}</strong> {t("ai_studio.meta_step2_suffix")}</span>
          </div>
          <div className="ai-guide-step">
            <span>3.</span>
            <span>{t("ai_studio.meta_step3")}</span>
          </div>
          <div className="ai-guide-step">
            <span>4.</span>
            <span>{t("ai_studio.meta_step4_prefix")} <strong>{t("ai_studio.generate_meta_tags_btn")}</strong> {t("ai_studio.meta_step4_suffix")}</span>
          </div>
        </div>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: metaPageType === "product" ? "1fr 1fr" : "repeat(3, 1fr)", gap: "12px", marginBottom: "16px" }}>
        <div className="ai-form-group">
          <label className="ai-label">{t("ai_studio.page_type_label")}</label>
          <select
            className="ai-textarea"
            style={{ height: "46px", padding: "8px 12px", background: "#ffffff" }}
            value={metaPageType}
            onChange={(e) => {
              setMetaPageType(e.target.value);
              setMetaSelectedProduct("");
            }}
          >
            <option value="homepage"> 🏠 {t("ai_studio.page_homepage")}</option>
            <option value="product"> 🛍️ {t("ai_studio.page_product")}</option>
            <option value="collection"> 🏷️ {t("ai_studio.page_collection")}</option>
            <option value="blog"> 📝 {t("ai_studio.page_blog")}</option>
          </select>
        </div>
        <div className="ai-form-group">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "4px" }}>
            <label className="ai-label" style={{ margin: 0 }}>{t("ai_studio.focus_keyword_label")}</label>
            <button
              type="button"
              onClick={() => {
                setMetaFocusKeyword("handmade organic lavender soap bar");
                setMetaPageType("product");
                showToast(" " + t("toasts.sample_prompt_loaded"));
              }}
              style={{
                background: "#fafafa",
                color: "#18181b",
                border: "1.5px solid #d4d4d8",
                borderRadius: "8px",
                padding: "2px 8px",
                fontSize: "10.5px",
                fontWeight: "600",
                cursor: "pointer",
                transition: "all 0.2s"
              }}
            >
               {t("ai_studio.try_example")}
            </button>
          </div>
          <input
            type="text"
            className="ai-textarea"
            style={{ height: "46px", padding: "8px 12px" }}
            placeholder={t("ai_studio.focus_keyword_placeholder")}
            value={metaFocusKeyword}
            onChange={(e) => setMetaFocusKeyword(e.target.value)}
          />
        </div>
        {metaPageType !== "product" && (
          <div className="ai-form-group">
            <label className="ai-label">{t("ai_studio.page_context_label")}</label>
            <input
              type="text"
              className="ai-textarea"
              style={{ height: "46px", padding: "8px 12px" }}
              placeholder={t("ai_studio.page_context_placeholder")}
              value={metaSelectedProduct}
              onChange={(e) => setMetaSelectedProduct(e.target.value)}
            />
          </div>
        )}
      </div>

      {metaPageType === "product" && (
        <div className="ai-form-group" style={{ marginBottom: "24px" }}>
          <label className="ai-label" style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <span style={{ fontSize: "14px", fontWeight: "700", color: "#1e293b" }}>{t("ai_studio.select_store_product")}</span>
            <span style={{ fontSize: "12px", color: "#18181b", fontWeight: "600", background: "#fafafa", border: "1px solid #d4d4d8", padding: "2px 8px", borderRadius: "12px" }}>
              {t("ai_studio.click_card_choose")}
            </span>
          </label>
          
          {storeProducts.length === 0 ? (
            <div style={{
              background: "#ffffff",
              border: "1.5px dashed #cbd5e1",
              borderRadius: "16px",
              padding: "32px 24px",
              textAlign: "center",
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "center",
              gap: "12px",
              marginTop: "10px",
              marginBottom: "10px"
            }}>
              <span style={{ fontSize: "32px" }}>🛍️</span>
              <div style={{ fontSize: "14px", fontWeight: 700, color: "#1e293b" }}>{t("ai_studio.no_products_found_title")}</div>
              <p style={{ fontSize: "12px", color: "#64748b", maxWidth: "320px", margin: 0, lineHeight: 1.5 }}>
                {t("ai_studio.no_products_found_desc")}
              </p>
            </div>
          ) : (
            <div className="ai-product-selector-container">
            <div className="ai-product-selector-header">
              <div className="ai-search-wrapper">
                <span className="ai-search-icon">🔍</span>
                <input
                  type="text"
                  className="ai-product-search"
                  placeholder={t("common.search")}
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
                {searchQuery && (
                  <button type="button" onClick={() => setSearchQuery("")} className="ai-clear-search">✕</button>
                )}
              </div>
              
              {categories.length > 2 && (
                <div className="ai-category-tabs">
                  {categories.slice(0, 6).map(cat => (
                    <button
                      key={cat}
                      type="button"
                      className={`ai-category-tab-btn ${selectedCategory === cat ? "active" : ""}`}
                      onClick={() => setSelectedCategory(cat)}
                    >
                      {cat}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="ai-product-grid">
              {paginatedProducts.length === 0 ? (
                <div className="ai-product-grid-scroll-empty">
                  <span style={{ fontSize: "24px" }}>🔍</span>
                  <div>{t("ai_studio.no_matching_products")}</div>
                </div>
              ) : (
                paginatedProducts.map((p: any) => {
                  const isSelected = metaSelectedProduct === p.id;
                  return (
                    <div
                      key={p.id}
                      onClick={() => setMetaSelectedProduct(p.id)}
                      className={`ai-product-card ${isSelected ? "selected" : ""}`}
                    >
                      {isSelected && <span className="ai-product-card-indicator" />}
                      
                      {/* Product Image Container */}
                      <div className="ai-product-card-image-wrap">
                        {p.imageUrl ? (
                          <img
                            src={p.imageUrl}
                            alt={p.title}
                            className="ai-product-card-image"
                          />
                        ) : (
                          <div style={{ fontSize: "24px" }}>🖼️</div>
                        )}
                      </div>

                      {/* Product Title */}
                      <div className="ai-product-card-title">
                        {p.title}
                      </div>

                      {/* Product Details (Type & Price) */}
                      <div className="ai-product-card-details">
                        <div className="ai-product-card-type">
                          {p.productType || "General"}
                        </div>
                        <div className="ai-product-card-price">
                          {p.currency} {parseFloat(p.price).toFixed(2)}
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {/* Pagination UI */}
            {totalPages > 1 && (
              <div className="ai-pagination">
                <button
                  type="button"
                  className="ai-pagination-btn"
                  onClick={() => setCurrentPage(prev => Math.max(prev - 1, 1))}
                  disabled={currentPage === 1}
                >
                  ← {t("common.back")}
                </button>
                <span className="ai-pagination-info">
                  Page {currentPage} of {totalPages}
                </span>
                <button
                  type="button"
                  className="ai-pagination-btn"
                  onClick={() => setCurrentPage(prev => Math.min(prev + 1, totalPages))}
                  disabled={currentPage === totalPages}
                >
                  Next →
                </button>
              </div>
            )}
          </div>
          )}
        </div>
      )}

      <button type="button" className="ai-btn ai-btn--primary" onClick={runMetaTags} disabled={isLoading || (metaPageType === "product" && storeProducts.length === 0)}>
        {isLoading ? (
          <><span className="ai-spin" /> {t("ai_studio.analyzing_seo_targets")}</>
        ) : (
          <><span>🏷️</span> {t("ai_studio.generate_meta_tags_btn")}</>
        )}
      </button>

      {metaTagsResult && (
        <div className="ai-result-box">
          <div className="ai-result-title"> 📋 {t("ai_studio.generated_meta_info")}</div>

          {/* Google SERP Preview Mockup */}
          <div style={{ padding: "16px 20px", background: "#ffffff", border: "1px solid #e2e8f0", borderRadius: "12px", boxShadow: "0 2px 10px rgba(0,0,0,0.03)" }}>
            <div style={{ fontSize: "11px", color: "#202124", display: "flex", gap: "6px", alignItems: "center" }}>
              <span style={{ background: "#f1f3f4", width: "16px", height: "16px", borderRadius: "50%", display: "inline-block", textAlign: "center", fontSize: "10px" }}>🔍</span>
              <span>{metaTagsResult.serp_preview?.url || "https://yourdomain.com"}</span>
            </div>
            <div style={{ color: "#1a0dab", fontSize: "19px", fontWeight: "500", marginTop: "4px", cursor: "pointer" }}>
              {metaTagsResult.meta_title}
            </div>
            <p style={{ color: "#4d5156", fontSize: "14px", margin: "4px 0 0 0", lineHeight: "1.5" }}>
              {metaTagsResult.meta_description}
            </p>
          </div>

          {/* Character meters */}
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "16px" }}>
            <div>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: "12px", fontWeight: "700" }}>
                <span>{t("ai_studio.title_char_count")}:</span>
                <span style={{ color: (metaTagsResult.character_counts?.title || metaTagsResult.meta_title?.length || 0) > 60 ? "#dc2626" : "#000000" }}>
                  {metaTagsResult.character_counts?.title || metaTagsResult.meta_title?.length || 0} / 60
                </span>
              </div>
              <div style={{ height: "6px", background: "#e2e8f0", borderRadius: "3px", overflow: "hidden", marginTop: "4px" }}>
                <div style={{ height: "100%", background: (metaTagsResult.character_counts?.title || metaTagsResult.meta_title?.length || 0) > 60 ? "#dc2626" : "#000000", width: `${Math.min(((metaTagsResult.character_counts?.title || metaTagsResult.meta_title?.length || 0) / 60) * 100, 100)}%` }} />
              </div>
            </div>
            <div>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: "12px", fontWeight: "700" }}>
                <span>{t("ai_studio.desc_char_count")}:</span>
                <span style={{ color: (metaTagsResult.character_counts?.description || metaTagsResult.meta_description?.length || 0) > 160 ? "#dc2626" : "#000000" }}>
                  {metaTagsResult.character_counts?.description || metaTagsResult.meta_description?.length || 0} / 160
                </span>
              </div>
              <div style={{ height: "6px", background: "#e2e8f0", borderRadius: "3px", overflow: "hidden", marginTop: "4px" }}>
                <div style={{ height: "100%", background: (metaTagsResult.character_counts?.description || metaTagsResult.meta_description?.length || 0) > 160 ? "#dc2626" : "#000000", width: `${Math.min(((metaTagsResult.character_counts?.description || metaTagsResult.meta_description?.length || 0) / 160) * 100, 100)}%` }} />
              </div>
            </div>
          </div>

          <div className="ai-tips">
            <div className="ai-tips-title"> 🎯 {t("ai_studio.content_and_keywords")}</div>
            <div style={{ display: "flex", flexDirection: "column", gap: "8px", background: "#ffffff", padding: "14px", border: "1px solid #cbd5e1", borderRadius: "10px" }}>
              <div style={{ fontSize: "13px" }}><strong>{t("ai_studio.focus_keyword_label")}:</strong> <code>{metaTagsResult.focus_keyword}</code></div>
              <div style={{ fontSize: "13px" }}>
                <strong>{t("ai_studio.secondary_keywords")}:</strong>{" "}
                {(metaTagsResult.secondary_keywords || []).map((skw: string, idx: number) => (
                  <span key={idx} style={{ background: "#f3f4f6", padding: "2px 6px", borderRadius: "4px", marginRight: "4px", fontSize: "11.5px" }}>{skw}</span>
                ))}
              </div>
            </div>
          </div>

          {metaTagsResult.improvement_tips && (
            <div className="ai-tips">
              <div className="ai-tips-title"> 💡 {t("ai_studio.meta_audit_recommendation")}</div>
              {(metaTagsResult.improvement_tips || []).map((tip: string, idx: number) => (
                <div key={idx} className="ai-tip">
                  <span className="ai-tip-num">{idx + 1}</span> {tip}
                </div>
              ))}
            </div>
          )}

          {/* Sync Keywords as Tags Selector */}
          {metaPageType === "product" && (
            <div style={{ borderTop: "1px dashed #cbd5e1", paddingTop: "12px", display: "flex", flexDirection: "column", gap: "10px", marginTop: "16px", marginBottom: "16px" }}>
              <span style={{ fontSize: "11.5px", fontWeight: "700", color: "#475569" }}>
                🏷️ {t("ai_studio.click_keywords_add_tags")}:
              </span>
              <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
                {[metaTagsResult.focus_keyword, ...(metaTagsResult.secondary_keywords || [])].filter(Boolean).map((kw: string, kidx: number) => {
                  const selected = isTagSelected(kw);
                  return (
                    <button
                      key={kidx}
                      type="button"
                      onClick={() => toggleTag(kw)}
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: "4px",
                        background: selected ? "#18181b" : "#f4f4f5",
                        color: selected ? "#ffffff" : "#475569",
                        border: "1px solid",
                        borderColor: selected ? "#18181b" : "#cbd5e1",
                        borderRadius: "20px",
                        padding: "4px 12px",
                        fontSize: "11px",
                        fontWeight: "600",
                        cursor: "pointer",
                        transition: "all 0.15s ease"
                      }}
                    >
                      {selected ? "✓" : "+"} {kw}
                    </button>
                  );
                })}
              </div>
              
              {/* Custom tag input */}
              <div style={{ display: "flex", gap: "8px", alignItems: "center", marginTop: "2px" }}>
                <span style={{ fontSize: "11.5px", color: "#64748b", fontWeight: "700" }}>{t("ai_studio.custom_tags")}:</span>
                <input
                  type="text"
                  className="ai-textarea"
                  style={{ height: "34px", padding: "4px 10px", fontSize: "12px", borderRadius: "8px", flex: 1 }}
                  placeholder={t("ai_studio.custom_tags_placeholder")}
                  value={customTags}
                  onChange={(e) => setCustomTags(e.target.value)}
                />
              </div>
            </div>
          )}

          <div style={{ display: "flex", gap: "10px", marginTop: "12px", flexWrap: "wrap" }}>
            <button
              type="button"
              className="ai-copy-btn"
              style={{ flex: 1, padding: "10px 0", textAlign: "center", minWidth: "150px" }}
              onClick={() => {
                navigator.clipboard.writeText(`Meta Title: ${metaTagsResult.meta_title}\nMeta Description: ${metaTagsResult.meta_description}`);
                showToast(" " + t("toasts.code_copied"));
              }}
            >
               {t("ai_studio.copy_text_meta_values")}
            </button>
            <button
              type="button"
              className="ai-btn ai-btn--inject"
              style={{ flex: 1, width: "auto", background: "#f4f4f5", border: "1.5px solid #d4d4d8", color: "#18181b", boxShadow: "none", minWidth: "150px" }}
              onClick={() => {
                navigator.clipboard.writeText(metaTagsResult.html_snippet || "");
                showToast(" " + t("toasts.code_copied"));
              }}
            >
               {t("ai_studio.copy_html_meta_tags")}
            </button>

            {metaPageType === "product" && (
              <button
                type="button"
                disabled={injectFetcher.state !== "idle" || !metaSelectedProduct || !metaSelectedProduct.startsWith("gid://shopify/Product/")}
                className="ai-btn ai-btn--inject"
                style={{
                  flex: 1.5,
                  width: "auto",
                  background: (!metaSelectedProduct || !metaSelectedProduct.startsWith("gid://shopify/Product/")) ? "#f1f5f9" : "linear-gradient(135deg, #18181b, #000000)",
                  color: (!metaSelectedProduct || !metaSelectedProduct.startsWith("gid://shopify/Product/")) ? "#94a3b8" : "#ffffff",
                  border: (!metaSelectedProduct || !metaSelectedProduct.startsWith("gid://shopify/Product/")) ? "1.5px dashed #cbd5e1" : "none",
                  cursor: (!metaSelectedProduct || !metaSelectedProduct.startsWith("gid://shopify/Product/")) ? "not-allowed" : "pointer",
                  boxShadow: "none",
                  minWidth: "180px"
                }}
                onClick={() => {
                  const seoTags = [metaTagsResult.focus_keyword, ...(metaTagsResult.secondary_keywords || [])]
                    .filter(Boolean)
                    .filter((kw: string) => isTagSelected(kw));
                  const customTagsList = (customTags || "")
                    .split(",")
                    .map((t: string) => t.trim())
                    .filter(Boolean);
                  const finalTags = [...seoTags, ...customTagsList];

                  injectFetcher.submit(
                    {
                      actionType: "inject_seo_tags",
                      productId: metaSelectedProduct,
                      title: metaTagsResult.meta_title || "",
                      description: metaTagsResult.meta_description || "",
                      tags: finalTags.join(",")
                    },
                    { method: "POST", action: "/api/ai" }
                  );
                }}
              >
                {injectFetcher.state !== "idle" ? (
                  <><span className="ai-spin" /> {t("ai_studio.syncing_seo")}</>
                ) : (!metaSelectedProduct || !metaSelectedProduct.startsWith("gid://shopify/Product/")) ? (
                  <>⚠️ {t("ai_studio.select_product_sync")}</>
                ) : (
                  <>⚡ {t("ai_studio.sync_seo_shopify")}</>
                )}
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

