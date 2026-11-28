import React from "react";
import { useFetcher } from "react-router";
import { useTranslation } from "react-i18next";

interface ProductDescPanelProps {
  productDescResult: any;
  isLoading: boolean;
  runProductDesc: () => void;
  descTone: string;
  setDescTone: (v: string) => void;
  descPersonality: string;
  setDescPersonality: (v: string) => void;
  activeDescProductIdx: number;
  setActiveDescProductIdx: (v: number) => void;
  showToast: (msg: string, type?: "success" | "error") => void;
  storeProducts: any[];
  descSelectedProduct: string;
  setDescSelectedProduct: (v: string) => void;
}

export function ProductDescPanel({
  productDescResult,
  isLoading,
  runProductDesc,
  descTone,
  setDescTone,
  descPersonality,
  setDescPersonality,
  activeDescProductIdx,
  setActiveDescProductIdx,
  showToast,
  storeProducts = [],
  descSelectedProduct,
  setDescSelectedProduct,
}: ProductDescPanelProps) {
  const { t } = useTranslation();
  const [showVideo, setShowVideo] = React.useState(false);
  const injectFetcher = useFetcher<any>();
  const [selectedTags, setSelectedTags] = React.useState<Record<string, boolean>>({});
  const [customTags, setCustomTags] = React.useState<Record<string, string>>({});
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

  const isTagSelected = (prodTitle: string, tag: string) => {
    const key = `${prodTitle}_${tag}`;
    return selectedTags[key] !== false; // defaults to true
  };

  const toggleTag = (prodTitle: string, tag: string) => {
    const key = `${prodTitle}_${tag}`;
    setSelectedTags(prev => ({
      ...prev,
      [key]: prev[key] === false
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
      {/* YouTube Video Modal Overlay */}
      {showVideo && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(0, 0, 0, 0.8)",
            backdropFilter: "blur(6px)",
            zIndex: 99999,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: "20px"
          }}
          onClick={() => setShowVideo(false)}
        >
          <div
            style={{
              background: "#000000",
              borderRadius: "16px",
              width: "100%",
              maxWidth: "800px",
              aspectRatio: "16/9",
              position: "relative",
              boxShadow: "0 25px 50px -12px rgba(0, 0, 0, 0.5)",
              overflow: "hidden",
              border: "1px solid #222222"
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setShowVideo(false)}
              style={{
                position: "absolute",
                top: "12px",
                right: "12px",
                background: "rgba(255, 255, 255, 0.3)",
                color: "#ffffff",
                border: "none",
                borderRadius: "50%",
                width: "32px",
                height: "32px",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                cursor: "pointer",
                fontSize: "16px",
                fontWeight: "bold",
                zIndex: 10,
                transition: "background 0.2s"
              }}
              onMouseOver={(e) => {
                e.currentTarget.style.background = "rgba(255, 255, 255, 0.5)";
              }}
              onMouseOut={(e) => {
                e.currentTarget.style.background = "rgba(255, 255, 255, 0.3)";
              }}
            >
              ✕
            </button>
            <iframe
              width="100%"
              height="100%"
              src="https://www.youtube.com/embed/RjLKL8BEiWQ?autoplay=1"
              title={t("ai_studio.product_desc_title")}
              frameBorder="0"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
              allowFullScreen
              style={{ border: "none" }}
            />
          </div>
        </div>
      )}

      <div className="ai-panel-header" style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "16px", width: "100%" }}>
        <div style={{ display: "flex", gap: "16px", alignItems: "flex-start", flex: 1 }}>
          <div className="ai-panel-icon">🛍️</div>
          <div>
            <div className="ai-panel-title">{t("ai_studio.product_desc_title")}</div>
            <div className="ai-panel-desc">
              {t("ai_studio.product_desc_subtitle")}
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setShowVideo(true)}
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: "8px",
            background: "#ffffff",
            color: "#0f172a",
            border: "1.5px solid #e2e8f0",
            borderRadius: "12px",
            padding: "8px 16px",
            fontSize: "13px",
            fontWeight: "700",
            cursor: "pointer",
            transition: "all 0.2s ease",
            boxShadow: "0 1px 3px rgba(0,0,0,0.05)",
            whiteSpace: "nowrap"
          }}
          onMouseOver={(e) => {
            e.currentTarget.style.background = "#f8fafc";
            e.currentTarget.style.borderColor = "#cbd5e1";
            e.currentTarget.style.transform = "translateY(-1px)";
          }}
          onMouseOut={(e) => {
            e.currentTarget.style.background = "#ffffff";
            e.currentTarget.style.borderColor = "#e2e8f0";
            e.currentTarget.style.transform = "translateY(0)";
          }}
        >
          {t("ai_studio.how_to_use_btn")}
        </button>
      </div>

      <div className="ai-form-group" style={{ marginBottom: "24px" }}>
        <label className="ai-label" style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <span style={{ fontSize: "14px", fontWeight: "700", color: "#1e293b" }}>{t("ai_studio.select_store_product")}</span>
          <span style={{ fontSize: "12px", color: "#18181b", fontWeight: "600", background: "#fafafa", border: "1.5px solid #d4d4d8", padding: "2px 8px", borderRadius: "12px" }}>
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
            <div style={{ fontSize: "14px", fontWeight: 700, color: "#1e293b" }}>{t("ai_studio.no_products_found_title")}</div>
            <p style={{ fontSize: "12px", color: "#64748b", maxWidth: "320px", margin: 0, lineHeight: 1.5 }}>
              {t("ai_studio.no_products_desc_warning")}
            </p>
          </div>
        ) : (
          <div className="ai-product-selector-container">
          <div className="ai-product-selector-header">
            <div className="ai-search-wrapper">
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
            {/* Always show "All Products" at the beginning of results if searchQuery is empty */}
            {!searchQuery && selectedCategory === "All" && currentPage === 1 && (
              <div
                onClick={() => setDescSelectedProduct("all")}
                className={`ai-product-card ai-product-card-all ${descSelectedProduct === "all" ? "selected" : ""}`}
              >
                {descSelectedProduct === "all" && <span className="ai-product-card-indicator" />}
                <div className="ai-product-card-title" style={{ height: "auto", marginBottom: "4px" }}>{t("ai_studio.all_products")}</div>
                <div className="ai-product-card-type" style={{ marginTop: "4px" }}>
                  {t("ai_studio.top_selling")}
                </div>
              </div>
            )}

            {paginatedProducts.length === 0 ? (
              <div className="ai-product-grid-scroll-empty">
                <div>{t("ai_studio.no_matching_products")}</div>
              </div>
            ) : (
              paginatedProducts.map((p: any) => {
                const isSelected = descSelectedProduct === p.id;
                return (
                  <div
                    key={p.id}
                    onClick={() => setDescSelectedProduct(p.id)}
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
                        <div style={{ fontSize: "14px", color: "#94a3b8" }}>No Image</div>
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

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "16px" }}>
        <div className="ai-form-group">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "4px" }}>
            <label className="ai-label" style={{ margin: 0 }}>{t("ai_studio.brand_personality_label")}</label>
            <button
              type="button"
              onClick={() => {
                setDescPersonality("Sophisticated, clean, nature-inspired, organic luxury");
                setDescTone("luxury");
                showToast(t("toasts.sample_prompt_loaded"));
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
            placeholder={t("ai_studio.brand_personality_placeholder")}
            value={descPersonality}
            onChange={(e) => setDescPersonality(e.target.value)}
          />
        </div>
        <div className="ai-form-group">
          <label className="ai-label">{t("ai_studio.tone_of_voice")}</label>
          <div style={{ display: "flex", gap: "4px", flexWrap: "wrap" }}>
            {["professional", "bold", "friendly", "luxury", "playful"].map((tKey) => (
              <button
                key={tKey}
                type="button"
                className={`ai-style-btn${descTone === tKey ? " ai-style-btn--active" : ""}`}
                style={{ padding: "6px 10px", textTransform: "capitalize", fontSize: "11px" }}
                onClick={() => setDescTone(tKey)}
              >
                {tKey}
              </button>
            ))}
          </div>
        </div>
      </div>

      <button type="button" className="ai-btn ai-btn--primary" onClick={runProductDesc} disabled={isLoading || storeProducts.length === 0}>
        {isLoading ? (
          <><span className="ai-spin" /> {t("ai_studio.writing_catalog_desc")}</>
        ) : (
          t("ai_studio.write_product_desc_btn")
        )}
      </button>

      {productDescResult && (
        <div className="ai-result-box">
          <div className="ai-result-header">
            <div className="ai-result-title">{t("ai_studio.optimized_descriptions")}</div>
            <span className="ai-copy-tone" style={{ margin: 0 }}>
              Tone: {descTone}
            </span>
          </div>

          {/* Horizontal tabs for each product returned */}
          <div style={{ display: "flex", gap: "4px", overflowX: "auto", paddingBottom: "4px", borderBottom: "1px solid #cbd5e1" }}>
            {(productDescResult.products || []).map((p: any, idx: number) => (
              <button
                key={idx}
                type="button"
                className={`ai-style-btn${activeDescProductIdx === idx ? " ai-style-btn--active" : ""}`}
                style={{ borderRadius: "8px 8px 0 0", borderBottom: "none", marginBottom: "-1px", padding: "8px 14px", whiteSpace: "nowrap" }}
                onClick={() => setActiveDescProductIdx(idx)}
              >
                {p.title}
              </button>
            ))}
          </div>

          {(() => {
            const p = (productDescResult.products || [])[activeDescProductIdx];
            if (!p) return null;
            return (
              <div style={{ display: "flex", flexDirection: "column", gap: "14px", padding: "16px", background: "#ffffff", border: "1px solid #e2e8f0", borderRadius: "0 0 12px 12px" }}>
                <div>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <span style={{ fontSize: "11px", fontWeight: "800", color: "#64748b", textTransform: "uppercase" }}>{t("ai_studio.short_pitch_label")}</span>
                    <button
                      type="button"
                      className="ai-copy-btn"
                      style={{ padding: "2px 8px", fontSize: "10.5px" }}
                      onClick={() => {
                        navigator.clipboard.writeText(p.short_description);
                        showToast(" " + t("toasts.code_copied"));
                      }}
                    >
                      {t("common.copy")}
                    </button>
                  </div>
                  <p style={{ fontSize: "13.5px", color: "#111", margin: "6px 0 0 0", fontWeight: "500", lineHeight: "1.5" }}>{p.short_description}</p>
                </div>

                <div style={{ borderTop: "1px solid #f1f5f9", paddingTop: "12px" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <span style={{ fontSize: "11px", fontWeight: "800", color: "#64748b", textTransform: "uppercase" }}>{t("ai_studio.long_desc_label")}</span>
                    <button
                      type="button"
                      className="ai-copy-btn"
                      style={{ padding: "2px 8px", fontSize: "10.5px" }}
                      onClick={() => {
                        navigator.clipboard.writeText(p.long_description);
                        showToast(" " + t("toasts.code_copied"));
                      }}
                    >
                      {t("common.copy")}
                    </button>
                  </div>
                  <p style={{ fontSize: "13px", color: "#334155", margin: "6px 0 0 0", lineHeight: "1.65", whiteSpace: "pre-line" }}>{p.long_description}</p>
                </div>

                <div style={{ borderTop: "1px solid #f1f5f9", paddingTop: "12px" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <span style={{ fontSize: "11px", fontWeight: "800", color: "#64748b", textTransform: "uppercase" }}>{t("ai_studio.feature_bullets_label")}</span>
                    <button
                      type="button"
                      className="ai-copy-btn"
                      style={{ padding: "2px 8px", fontSize: "10.5px" }}
                      onClick={() => {
                        navigator.clipboard.writeText((p.bullet_points || []).join("\n"));
                        showToast(" " + t("toasts.code_copied"));
                      }}
                    >
                      {t("common.copy")}
                    </button>
                  </div>
                  <ul style={{ margin: "6px 0 0 0", paddingLeft: "20px", fontSize: "13px", color: "#334155", lineHeight: "1.6" }}>
                    {(p.bullet_points || []).map((bullet: string, bidx: number) => (
                      <li key={bidx} style={{ marginBottom: "4px" }}>{bullet}</li>
                    ))}
                  </ul>
                </div>

                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", borderTop: "1px dashed #cbd5e1", paddingTop: "12px", flexWrap: "wrap", gap: "10px" }}>
                  <div>
                    <span style={{ fontSize: "11px", fontWeight: "700", color: "#64748b" }}>{t("ai_studio.seo_keywords_label")}: </span>
                    {(p.seo_keywords || []).map((kw: string, kidx: number) => (
                      <span key={kidx} style={{ fontSize: "10.5px", background: "#f1f5f9", color: "#475569", padding: "2px 6px", borderRadius: "4px", marginRight: "4px" }}>{kw}</span>
                    ))}
                  </div>
                  <span style={{ fontSize: "12px", color: "#000000", fontWeight: "700" }}>{t("ai_studio.cta_button_text_label")} <strong>{p.cta_text || "Add to Cart"}</strong></span>
                </div>

                {/* Sync Keywords as Tags Selector */}
                <div style={{ borderTop: "1px dashed #cbd5e1", paddingTop: "12px", display: "flex", flexDirection: "column", gap: "10px" }}>
                  <span style={{ fontSize: "11.5px", fontWeight: "700", color: "#475569" }}>
                    🏷️ {t("ai_studio.click_keywords_add_tags")}:
                  </span>
                  <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
                    {(p.seo_keywords || []).map((kw: string, kidx: number) => {
                      const selected = isTagSelected(p.title, kw);
                      return (
                        <button
                          key={kidx}
                          type="button"
                          onClick={() => toggleTag(p.title, kw)}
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
                      value={customTags[p.title] || ""}
                      onChange={(e) => setCustomTags(prev => ({ ...prev, [p.title]: e.target.value }))}
                    />
                  </div>
                </div>

                {/* Inject to Shopify Button */}
                {p.id && (
                  <div style={{ borderTop: "1px solid #f1f5f9", paddingTop: "12px", display: "flex", justifyContent: "flex-end" }}>
                    <button
                      type="button"
                      disabled={injectFetcher.state !== "idle"}
                      className="ai-btn ai-btn--inject"
                      style={{
                        width: "auto",
                        padding: "8px 18px",
                        fontSize: "12.5px",
                        background: "linear-gradient(135deg, #18181b, #000000)",
                        color: "#ffffff",
                        borderRadius: "10px",
                        boxShadow: "none"
                      }}
                      onClick={() => {
                        const descriptionHtml = `
                          <p><strong>${p.short_description}</strong></p>
                          <p>${p.long_description.replace(/\n/g, "<br/>")}</p>
                          <h3>Key Benefits</h3>
                          <ul>
                            ${(p.bullet_points || []).map((bullet: string) => `<li>${bullet}</li>`).join("")}
                          </ul>
                        `.trim();

                        const seoTags = (p.seo_keywords || [])
                          .filter((kw: string) => isTagSelected(p.title, kw));
                        const customTagsList = (customTags[p.title] || "")
                          .split(",")
                          .map((t: string) => t.trim())
                          .filter(Boolean);
                        const finalTags = [...seoTags, ...customTagsList];

                        injectFetcher.submit(
                          {
                            actionType: "inject_product_description",
                            productId: p.id,
                            descriptionHtml,
                            tags: finalTags.join(",")
                          },
                          { method: "POST", action: "/api/ai" }
                        );
                      }}
                    >
                      {injectFetcher.state !== "idle" ? (
                        <><span className="ai-spin" /> {t("ai_studio.syncing_desc_tags")}</>
                      ) : (
                        <>⚡ {t("ai_studio.sync_to_shopify_product")}</>
                      )}
                    </button>
                  </div>
                )}
              </div>
            );
          })()}
        </div>
      )}
    </div>
  );
}

