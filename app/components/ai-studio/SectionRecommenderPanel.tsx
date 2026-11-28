import React from "react";
import { useTranslation } from "react-i18next";

interface SectionRecommenderPanelProps {
  recommenderResult: any;
  isLoading: boolean;
  runRecommender: () => void;
  setLiquidPrompt: (p: string) => void;
  setActiveTab: (t: any) => void;
  showToast: (msg: string, type?: "success" | "error") => void;
}

export function SectionRecommenderPanel({
  recommenderResult,
  isLoading,
  runRecommender,
  setLiquidPrompt,
  setActiveTab,
  showToast,
}: SectionRecommenderPanelProps) {
  const { t } = useTranslation();

  return (
    <div className="ai-panel">
      <div className="ai-panel-header">
        <div>
          <div className="ai-panel-title">{t("ai_studio.recommender_title")}</div>
          <div className="ai-panel-desc">
            {t("ai_studio.recommender_desc")}
          </div>
        </div>
      </div>

      <button type="button" className="ai-btn ai-btn--primary" onClick={runRecommender} disabled={isLoading}>
        {isLoading ? (
          <><span className="ai-spin" /> {t("ai_studio.scanning_store_context")}</>
        ) : (
          t("ai_studio.scan_recommend_btn")
        )}
      </button>

      {recommenderResult && recommenderResult.recommendations && (
        <div className="ai-result-box">
          <div className="ai-result-title">{t("ai_studio.recommendations_report")}</div>
          <div className="ai-brand-summary" style={{ marginBottom: "16px" }}>
            <span>{t("ai_studio.store_category")}: {recommenderResult.recommendations?.store_type || "E-commerce"}</span>
            {recommenderResult.recommendations?.biggest_gap && (
              <div style={{ marginTop: "6px", fontSize: "12.5px" }}>
                <strong>{t("ai_studio.biggest_gap")}:</strong> {recommenderResult.recommendations.biggest_gap}
              </div>
            )}
          </div>

          <div className="ai-tips">
            <div className="ai-tips-title">{t("ai_studio.recommended_custom_sections")}</div>
            <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
              {(recommenderResult.recommendations.sections || recommenderResult.recommendations.recommendations || []).map((rec: any, idx: number) => {
                const priorityColor = rec.priority === "High" || rec.priority === "high" ? "#991b1b" : "#92400e";
                const priorityBg = rec.priority === "High" || rec.priority === "high" ? "#fee2e2" : "#fef3c7";
                return (
                  <div key={idx} className="ai-color-chip" style={{ justifyContent: "space-between", padding: "14px", border: "1.5px solid #e2e8f0", background: "#ffffff", borderRadius: "10px", flexWrap: "wrap" }}>
                    <div style={{ flex: 1, minWidth: "220px" }}>
                      <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "4px" }}>
                        <span style={{ fontSize: "14px", fontWeight: "700", color: "#000000" }}>{rec.section_name}</span>
                        <span style={{
                          fontSize: "10px",
                          fontWeight: "800",
                          padding: "2px 8px",
                          borderRadius: "999px",
                          background: priorityBg,
                          color: priorityColor,
                          border: "1px solid"
                        }}>
                          {rec.priority} {t("ai_studio.priority")}
                        </span>
                      </div>
                      <p style={{ fontSize: "12.5px", color: "#475569", margin: "0 0 6px 0", lineHeight: "1.4" }}>{rec.reason}</p>
                      <div style={{ display: "flex", gap: "12px", alignItems: "center" }}>
                        <span style={{ fontSize: "12px", color: "#000000", fontWeight: "700" }}>{t("ai_studio.expected_impact")}: {rec.expected_impact}</span>
                      </div>
                    </div>
                    <button
                      type="button"
                      className="ai-btn ai-btn--primary"
                      style={{ padding: "6px 14px", fontSize: "12px", height: "auto" }}
                      onClick={() => {
                        setLiquidPrompt(`Create a ${rec.section_name} block for ${recommenderResult.recommendations?.store_type || "my"} store. Details: ${rec.reason}`);
                        setActiveTab("builder");
                        showToast(t("toasts.copied_recommendation"));
                      }}
                    >
                      {t("ai_studio.generate_liquid_btn")}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

