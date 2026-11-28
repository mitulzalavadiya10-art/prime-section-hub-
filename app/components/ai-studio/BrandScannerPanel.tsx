import React from "react";
import { useTranslation } from "react-i18next";

interface BrandScannerPanelProps {
  brandResult: any;
  isLoading: boolean;
  runBrandScan: () => void;
  setLiquidPrompt: (p: string) => void;
  setActiveTab: (t: any) => void;
  showToast: (msg: string, type?: "success" | "error") => void;
}

export function BrandScannerPanel({
  brandResult,
  isLoading,
  runBrandScan,
  setLiquidPrompt,
  setActiveTab,
  showToast,
}: BrandScannerPanelProps) {
  const { t } = useTranslation();

  return (
    <div className="ai-panel">
      <div className="ai-panel-header">
        <div className="ai-panel-icon"></div>
        <div>
          <div className="ai-panel-title">{t("ai_studio.brand_scanner_title")}</div>
          <div className="ai-panel-desc">
            {t("ai_studio.brand_scanner_desc")}
          </div>
        </div>
      </div>

      {/* How to use Guide */}
      <div className="ai-guide-card">
        <div className="ai-guide-title"> {t("ai_studio.brand_scanner_how_to")}</div>
        <div className="ai-guide-steps">
          <div className="ai-guide-step">
            <span>1.</span>
            <span>{t("ai_studio.brand_scanner_step1_prefix")}<strong>{t("ai_studio.brand_scanner_step1_bold")}</strong>{t("ai_studio.brand_scanner_step1_suffix")}</span>
          </div>
          <div className="ai-guide-step">
            <span>2.</span>
            <span>{t("ai_studio.brand_scanner_step2")}</span>
          </div>
          <div className="ai-guide-step">
            <span>3.</span>
            <span>{t("ai_studio.brand_scanner_step3")}</span>
          </div>
        </div>
      </div>

      <div className="ai-info-cards">
        {[
          { icon: "🎨", title: t("ai_studio.theme_colors_title"), desc: t("ai_studio.theme_colors_desc") },
          { icon: "🛍️", title: t("ai_studio.product_analysis_title"), desc: t("ai_studio.product_analysis_desc") },
          { icon: "⚡", title: t("ai_studio.css_vars_title"), desc: t("ai_studio.css_vars_desc") },
        ].map((card) => (
          <div key={card.title} className="ai-info-card">
            <span className="ai-info-icon">{card.icon}</span>
            <div>
              <div className="ai-info-title">{card.title}</div>
              <div className="ai-info-desc">{card.desc}</div>
            </div>
          </div>
        ))}
      </div>

      <button type="button" className="ai-btn ai-btn--primary" onClick={runBrandScan} disabled={isLoading}>
        {isLoading ? (
          <><span className="ai-spin" /> {t("ai_studio.scanning_store")}</>
        ) : (
          <><span>🔍</span> {t("ai_studio.scan_brand_btn")}</>
        )}
      </button>

      {brandResult && (
        <div className="ai-result-box">
          <div className="ai-result-title"> {t("ai_studio.brand_analysis_complete")}</div>
          {brandResult.brandAnalysis?.brand_summary && (
            <div className="ai-brand-summary">
              📝 {brandResult.brandAnalysis.brand_summary}
            </div>
          )}
          {brandResult.brandAnalysis?.tone_of_voice && (
            <div style={{ display: "flex", gap: "8px", alignItems: "center" }}>
              <span style={{ fontSize: "12px", fontWeight: "700", color: "#666666" }}>{t("ai_studio.tone_of_voice")}:</span>
              <span className="ai-copy-tone" style={{ margin: 0 }}>{brandResult.brandAnalysis.tone_of_voice}</span>
            </div>
          )}
          {brandResult.brandAnalysis?.recommended_sections?.length > 0 && (
            <div className="ai-tips">
              <div className="ai-tips-title"> {t("ai_studio.recommended_sections_title")}</div>
              <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                {brandResult.brandAnalysis.recommended_sections.map((rec: string, i: number) => (
                  <div
                    key={i}
                    className="ai-color-chip"
                    style={{ justifyContent: "space-between", cursor: "pointer", transition: "all 0.2s" }}
                    onClick={() => {
                      setLiquidPrompt(rec);
                      setActiveTab("liquid");
                      showToast(" " + t("toasts.copied_recommendation"));
                    }}
                  >
                    <div style={{ display: "flex", gap: "10px", alignItems: "center" }}>
                      <span style={{ fontSize: "16px" }}>⚡</span>
                      <span style={{ fontSize: "13px", color: "#111111", fontWeight: "500" }}>{rec}</span>
                    </div>
                    <button type="button" className="ai-copy-btn" style={{ padding: "4px 10px", fontSize: "11px" }}>{t("ai_studio.build_btn")} →</button>
                  </div>
                ))}
              </div>
            </div>
          )}
          {brandResult.brandAnalysis?.css_variables && (
            <div className="ai-colors-grid">
              {Object.entries(brandResult.brandAnalysis.css_variables).map(([key, value]: any) => (
                <div key={key} className="ai-color-chip">
                  {value?.startsWith("#") && (
                    <span className="ai-color-dot" style={{ background: value }} />
                  )}
                  <div>
                    <div className="ai-color-key">{key.replace(/_/g, " ")}</div>
                    <div className="ai-color-val">{value}</div>
                  </div>
                </div>
              ))}
            </div>
          )}
          {brandResult.brandAnalysis?.copywriting_tips?.length > 0 && (
            <div className="ai-tips">
              <div className="ai-tips-title"> {t("ai_studio.copywriting_tips_title")}</div>
              {brandResult.brandAnalysis.copywriting_tips.map((tip: string, i: number) => (
                <div key={i} className="ai-tip">
                  <span className="ai-tip-num">{i + 1}</span>{tip}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
