import React from "react";
import { useNavigate } from "react-router";
import { useTranslation } from "react-i18next";

interface StoreAuditPanelProps {
  auditResult: any;
  isLoading: boolean;
  runStoreAudit: () => void;
  showToast: (msg: string, type?: "success" | "error") => void;
}

export function StoreAuditPanel({
  auditResult,
  isLoading,
  runStoreAudit,
  showToast,
}: StoreAuditPanelProps) {
  const navigate = useNavigate();
  const { t } = useTranslation();

  return (
    <div className="ai-panel">
      <div className="ai-panel-header">
        <div>
          <div className="ai-panel-title">{t("ai_studio.store_audit.title")}</div>
          <div className="ai-panel-desc">
            {t("ai_studio.store_audit.desc")}
          </div>
        </div>
      </div>

      <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
        <button type="button" className="ai-btn ai-btn--primary" onClick={runStoreAudit} disabled={isLoading}>
          {isLoading ? (
            <><span className="ai-spin" /> {t("ai_studio.store_audit.crawling")}</>
          ) : (
            t("ai_studio.store_audit.submit_btn")
          )}
        </button>

        {!auditResult && (
          <button
            type="button"
            className="ai-btn"
            style={{
              background: "#ffffff",
              color: "#0f172a",
              border: "1.5px solid #cbd5e1",
              boxShadow: "0 1px 3px rgba(0,0,0,0.05)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              gap: "8px",
              fontWeight: "600",
              cursor: "pointer",
              transition: "all 0.2s ease"
            }}
            onClick={() => {
              navigate("/app/sections");
            }}
          >
            {t("ai_studio.store_audit.browse_catalog")}
          </button>
        )}
      </div>

      {auditResult && (
        <div className="ai-result-box" style={{ background: "#ffffff", border: "1px solid #cbd5e1" }}>
          {/* Audit summary card */}
          <div style={{ display: "flex", gap: "24px", alignItems: "center", borderBottom: "1.5px solid #cbd5e1", paddingBottom: "20px", flexWrap: "wrap" }}>
            <div style={{ width: "100px", height: "100px", borderRadius: "50%", background: "#f4f4f5", border: "4px solid #000000", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", position: "relative" }}>
              <span style={{ fontSize: "28px", fontWeight: "900", color: "#000000" }}>{auditResult.overall_score}</span>
              <span style={{ fontSize: "10px", color: "#64748b", fontWeight: "700" }}>{t("ai_studio.store_audit.score_label")}</span>
            </div>
            <div style={{ flex: 1, minWidth: "200px" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                <span style={{ fontSize: "20px", fontWeight: "900", color: "#0f172a" }}>
                  {t("ai_studio.store_audit.grade_label", { grade: auditResult.grade })}
                </span>
                <span style={{ background: "#f4f4f5", color: "#000000", border: "1px solid #e4e4e7", padding: "2px 8px", borderRadius: "999px", fontSize: "11px", fontWeight: "800" }}>
                  {auditResult.estimated_revenue_impact || t("ai_studio.store_audit.potential_identified")}
                </span>
              </div>
              <p style={{ fontSize: "13.5px", color: "#475569", margin: "6px 0 0 0", lineHeight: "1.6" }}>{auditResult.summary}</p>
            </div>
          </div>

          {/* Score category details */}
          <div className="ai-tips" style={{ marginTop: "16px" }}>
            <div className="ai-tips-title">{t("ai_studio.store_audit.category_ratings_title")}</div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: "12px" }}>
              {(auditResult.categories || []).map((cat: any, idx: number) => (
                <div key={idx} style={{ border: "1px solid #e2e8f0", borderRadius: "12px", padding: "14px", background: "#f8fafc" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <span style={{ fontSize: "14px", fontWeight: "800" }}>{cat.icon} {cat.name}</span>
                    <span style={{ fontWeight: "900", color: cat.score >= 80 ? "#000000" : cat.score >= 50 ? "#4b5563" : "#9ca3af" }}>{cat.score}/100</span>
                  </div>
                  <div style={{ height: "4px", background: "#e2e8f0", borderRadius: "2px", overflow: "hidden", marginTop: "8px" }}>
                    <div style={{ height: "100%", background: cat.score >= 80 ? "#000000" : cat.score >= 50 ? "#4b5563" : "#9ca3af", width: `${cat.score}%` }} />
                  </div>
                  <div style={{ marginTop: "10px", fontSize: "11.5px", color: "#64748b" }}>
                    <strong>{t("ai_studio.store_audit.issues_label")}</strong> {cat.issues?.length || 0} | <strong>{t("ai_studio.store_audit.wins_label")}</strong> {cat.wins?.length || 0}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Critical actions list */}
          <div className="ai-tips" style={{ marginTop: "20px" }}>
            <div className="ai-tips-title">{t("ai_studio.store_audit.critical_items_title")}</div>
            <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
              {(auditResult.critical_actions || []).map((item: any, idx: number) => {
                const impactColor = item.impact === "high" ? "#000000" : item.impact === "medium" ? "#52525b" : "#71717a";
                const impactBorder = item.impact === "high" ? "#000000" : item.impact === "medium" ? "#d4d4d8" : "#cbd5e1";
                return (
                  <div key={idx} style={{ display: "flex", gap: "12px", padding: "14px", border: "1.5px solid #eef2eb", borderRadius: "10px", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap" }}>
                    <div style={{ display: "flex", gap: "12px", alignItems: "center" }}>
                      <span style={{ background: "#000000", color: "#ffffff", width: "24px", height: "24px", borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "11px", fontWeight: "900", flexShrink: 0 }}>!</span>
                      <div>
                        <p style={{ fontSize: "13.5px", fontWeight: "700", margin: 0, color: "#1e293b" }}>{item.action}</p>
                        <span style={{ fontSize: "10.5px", color: "#64748b" }}>{t("ai_studio.store_audit.category_item_label")} {item.category}</span>
                      </div>
                    </div>
                    <div style={{ display: "flex", gap: "6px" }}>
                      <span style={{ fontSize: "9px", fontWeight: "800", padding: "2px 6px", borderRadius: "4px", background: "#fafafa", color: impactColor, border: `1px solid ${impactBorder}` }}>
                        {t("ai_studio.store_audit.impact_label", { impact: item.impact })}
                      </span>
                      <span style={{ fontSize: "9px", fontWeight: "800", padding: "2px 6px", borderRadius: "4px", background: "#f3f4f6", color: "#475569", border: "1px solid #cbd5e1" }}>
                        {t("ai_studio.store_audit.effort_label", { effort: item.effort })}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Quick wins */}
          {auditResult.quick_wins?.length > 0 && (
            <div className="ai-tips" style={{ marginTop: "20px" }}>
              <div className="ai-tips-title" style={{ color: "#000000" }}>{t("ai_studio.store_audit.quick_wins_title")}</div>
              {auditResult.quick_wins.map((win: string, idx: number) => (
                <div key={idx} className="ai-tip">
                  <span className="ai-tip-num" style={{ background: "#f4f4f5", color: "#000000", borderColor: "#e4e4e7" }}></span> {win}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
