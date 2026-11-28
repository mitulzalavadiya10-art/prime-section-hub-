import React, { useState } from "react";
import { useTranslation } from "react-i18next";

interface ColorPalettePanelProps {
  hasGrowthAccess: boolean;
  navigate: (path: string) => void;
  colorPaletteResult: any;
  isLoading: boolean;
  runColorPalette: () => void;
  colorMood: string;
  setColorMood: (v: string) => void;
  colorStoreType: string;
  setColorStoreType: (v: string) => void;
  colorHarmony: string;
  setColorHarmony: (v: string) => void;
  setLiquidPrompt: (v: string) => void;
  setActiveTab: (t: any) => void;
  showToast: (msg: string, type?: "success" | "error") => void;
}

export function ColorPalettePanel({
  hasGrowthAccess,
  navigate,
  colorPaletteResult,
  isLoading,
  runColorPalette,
  colorMood,
  setColorMood,
  colorStoreType,
  setColorStoreType,
  colorHarmony,
  setColorHarmony,
  setLiquidPrompt,
  setActiveTab,
  showToast,
}: ColorPalettePanelProps) {
  const { t } = useTranslation();
  const [isCopied, setIsCopied] = useState(false);
  const [showVideo, setShowVideo] = useState(false);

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
              src="https://www.youtube.com/embed/bFgpeJPlMBU?autoplay=1"
              title={t("ai_studio.color_palette_title")}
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
          <div className="ai-panel-icon">🎨</div>
          <div>
            <div className="ai-panel-title">{t("ai_studio.color_palette_title")}</div>
            <div className="ai-panel-desc">
              {t("ai_studio.color_palette_desc")}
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
          <span style={{ fontSize: "14px", color: "#0f172a" }}>▶</span> {t("ai_studio.how_to_use_btn")}
        </button>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "16px" }}>
        <div className="ai-form-group">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "4px" }}>
            <label className="ai-label" style={{ margin: 0 }}>{t("ai_studio.brand_mood_label")}</label>
            <button
              type="button"
              onClick={() => {
                setColorMood("Cozy organic pastel sage and warm peach");
                setColorStoreType("beauty");
                setColorHarmony("analogous");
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
            placeholder={t("ai_studio.brand_mood_placeholder")}
            value={colorMood}
            onChange={(e) => setColorMood(e.target.value)}
          />
        </div>
        <div className="ai-form-group">
          <label className="ai-label">{t("ai_studio.store_niche_label")}</label>
          <select
            className="ai-textarea"
            style={{ height: "46px", padding: "8px 12px", background: "#ffffff" }}
            value={colorStoreType}
            onChange={(e) => setColorStoreType(e.target.value)}
          >
            <option value="fashion"> 👗 {t("ai_studio.niche_fashion")}</option>
            <option value="electronics"> 🎧 {t("ai_studio.niche_tech")}</option>
            <option value="beauty"> 💄 {t("ai_studio.niche_beauty")}</option>
            <option value="food"> 🍔 {t("ai_studio.niche_food")}</option>
            <option value="home"> 🛋️ {t("ai_studio.niche_home")}</option>
            <option value="other"> 📦 {t("ai_studio.niche_general")}</option>
          </select>
        </div>
      </div>

      <div className="ai-form-group" style={{ marginTop: "4px" }}>
        <label className="ai-label">{t("ai_studio.harmony_type_label")}</label>
        <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
          {[
            { id: "complementary", label: t("ai_studio.harmony_complementary"), desc: t("ai_studio.harmony_complementary_desc") },
            { id: "analogous", label: t("ai_studio.harmony_analogous"), desc: t("ai_studio.harmony_analogous_desc") },
            { id: "triadic", label: t("ai_studio.harmony_triadic"), desc: t("ai_studio.harmony_triadic_desc") }
          ].map((harmony) => (
            <button
              key={harmony.id}
              type="button"
              className={`ai-style-btn${colorHarmony === harmony.id ? " ai-style-btn--active" : ""}`}
              style={{ flex: 1, padding: "12px", minWidth: "180px", display: "flex", flexDirection: "column", gap: "4px", alignItems: "center" }}
              onClick={() => setColorHarmony(harmony.id)}
            >
              <span style={{ fontWeight: "700" }}>{harmony.label}</span>
              <span style={{ fontSize: "10px", opacity: 0.8 }}>{harmony.desc}</span>
            </button>
          ))}
        </div>
      </div>

      <button type="button" className="ai-btn ai-btn--primary" onClick={runColorPalette} disabled={isLoading}>
        {isLoading ? (
          <><span className="ai-spin" /> {t("ai_studio.rendering_color_harmony")}</>
        ) : (
          <><span>🎨</span> {t("ai_studio.create_palette_btn")}</>
        )}
      </button>

      {colorPaletteResult && (
        <div className="ai-result-box">
          <div className="ai-result-header">
            <div className="ai-result-title"> 🎨 {colorPaletteResult.palette_name || "New Color Palette"}</div>
            <span className="ai-copy-tone" style={{ margin: 0 }}>
              Harmony: {colorPaletteResult.harmony_type || colorHarmony}
            </span>
          </div>

          {colorPaletteResult.mood_description && (
            <div className="ai-brand-summary"> 📝 {colorPaletteResult.mood_description}</div>
          )}

          <div className="ai-colors-grid" style={{ gap: "12px" }}>
            {Object.entries(colorPaletteResult.colors || {}).map(([key, c]: any) => (
              <div key={key} className="ai-color-chip" style={{ flex: "1 1 200px", background: "#ffffff", border: "1px solid #cbd5e1" }}>
                <span className="ai-color-dot" style={{ background: c.hex, width: "32px", height: "32px" }} />
                <div>
                  <div className="ai-color-key" style={{ textTransform: "uppercase", fontWeight: "800", fontSize: "10px" }}>{key.replace(/_/g, " ")}</div>
                  <div className="ai-color-val" style={{ fontSize: "14px" }}>{c.hex}</div>
                  <div style={{ fontSize: "10px", color: "#64748b", marginTop: "2px" }}>{c.usage}</div>
                </div>
              </div>
            ))}
          </div>

          {colorPaletteResult.css_variables && (
            <div className="ai-tips" style={{ marginTop: "12px" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <div className="ai-tips-title"> {t("ai_studio.css_custom_props")}</div>
                <button
                  type="button"
                  className="ai-copy-btn"
                  style={{
                    padding: "4px 12px",
                    fontSize: "11px",
                    background: isCopied ? "#f0fdf4" : "",
                    borderColor: isCopied ? "#bbf7d0" : "",
                    color: isCopied ? "#16a34a" : ""
                  }}
                  onClick={() => {
                    navigator.clipboard.writeText(colorPaletteResult.css_variables);
                    showToast(" " + t("toasts.code_copied"));
                    setIsCopied(true);
                    setTimeout(() => setIsCopied(false), 2000);
                  }}
                >
                  {isCopied ? " ✓ " + t("common.copy") : t("ai_studio.copy_css_vars")}
                </button>
              </div>
              <pre className="ai-code-block" style={{ maxHeight: "150px" }}>{colorPaletteResult.css_variables}</pre>
            </div>
          )}

          <div style={{ display: "flex", flexDirection: "column", gap: "12px", marginTop: "16px", borderTop: "1px solid #e2e8f0", paddingTop: "14px" }}>
            <div style={{ display: "flex", gap: "10px", flexWrap: "wrap", alignItems: "center" }}>
              {colorPaletteResult.accessibility_note && (
                <div className="ai-brand-summary" style={{ flex: 1, borderLeft: "4px solid #18181b", background: "#fafafa", margin: 0, fontSize: "12.5px" }}>
                  <strong> 👁️ {t("ai_studio.accessibility_contrast")}:</strong> {colorPaletteResult.accessibility_note}
                </div>
              )}
              <button
                type="button"
                className="ai-btn ai-btn--inject"
                style={{ width: "auto", flexShrink: 0, background: "linear-gradient(135deg, #18181b, #000000)", boxShadow: "none" }}
                onClick={() => {
                  const colorsRaw = colorPaletteResult?.colors || {};
                  const colorsObj: any = {};
                  if (Array.isArray(colorsRaw)) {
                    colorsRaw.forEach((c: any) => {
                      if (c && c.name) colorsObj[c.name.toLowerCase()] = c;
                    });
                  } else if (typeof colorsRaw === "object") {
                    Object.entries(colorsRaw).forEach(([key, val]: any) => {
                      colorsObj[key.toLowerCase()] = val;
                    });
                  }
                  const primaryHex = colorsObj.primary?.hex || colorsObj.primary_color?.hex || "#000";
                  const ctaHex = colorsObj.cta?.hex || colorsObj.cta_color?.hex || colorsObj.accent?.hex || "#ff0000";
                  const bgHex = colorsObj.background?.hex || colorsObj.bg_color?.hex || "#fff";

                  setLiquidPrompt(`Generate a responsive hero section using these colors: Primary: ${primaryHex}, CTA background: ${ctaHex}, Body Background: ${bgHex}.`);
                  setActiveTab("liquid");
                  showToast(" " + t("toasts.copied_recommendation"));
                }}
              >
                 🎨 {t("ai_studio.use_palette_builder")}
              </button>
            </div>

            {/* Explanation / Guide block */}
            <div style={{
              background: "#fafafa",
              border: "1px solid #e4e4e7",
              borderRadius: "10px",
              padding: "12px 14px",
              fontSize: "12px",
              color: "#52525b",
              lineHeight: "1.5"
            }}>
              <strong style={{ color: "#27272a" }}> 💡 {t("ai_studio.use_palette_guide_title")}</strong>
              <ul style={{ margin: "6px 0 0 16px", padding: 0 }}>
                <li>{t("ai_studio.use_palette_guide_step1")}</li>
                <li>{t("ai_studio.use_palette_guide_step2")}</li>
                <li>{t("ai_studio.use_palette_guide_step3")}</li>
              </ul>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

