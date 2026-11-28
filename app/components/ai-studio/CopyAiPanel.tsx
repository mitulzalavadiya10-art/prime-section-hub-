import React from "react";
import { useTranslation } from "react-i18next";

interface CopyAiPanelProps {
  copyContext: string;
  setCopyContext: (v: string) => void;
  copyType: string;
  setCopyType: (v: string) => void;
  runCopyGen: () => void;
  isLoading: boolean;
  copyVariations: any[];
  generatedCopies: any[];
  showToast: (msg: string, type?: "success" | "error") => void;
  fetcher: any;
}

export function CopyAiPanel({
  copyContext,
  setCopyContext,
  copyType,
  setCopyType,
  runCopyGen,
  isLoading,
  copyVariations,
  generatedCopies,
  showToast,
  fetcher,
}: CopyAiPanelProps) {
  const { t } = useTranslation();

  return (
    <div className="ai-panel">
      <div className="ai-panel-header">
        <div className="ai-panel-icon">✍️</div>
        <div>
          <div className="ai-panel-title">{t("ai_studio.copy_ai_title")}</div>
          <div className="ai-panel-desc">
            {t("ai_studio.copy_ai_desc")}
          </div>
        </div>
      </div>

      {/* How to use Guide */}
      <div className="ai-guide-card">
        <div className="ai-guide-title"> 📖 {t("ai_studio.copy_ai_how_to")}</div>
        <div className="ai-guide-steps">
          <div className="ai-guide-step">
            <span>1.</span>
            <span>{t("ai_studio.copy_ai_step1")}</span>
          </div>
          <div className="ai-guide-step">
            <span>2.</span>
            <span>{t("ai_studio.copy_ai_step2")}</span>
          </div>
          <div className="ai-guide-step">
            <span>3.</span>
            <span>{t("ai_studio.copy_ai_step3_prefix")} <strong>{t("ai_studio.generate_copy_btn")}</strong>. {t("ai_studio.copy_ai_step3_suffix")}</span>
          </div>
        </div>
      </div>

      <div className="ai-form-group">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "4px" }}>
          <label className="ai-label" style={{ margin: 0 }}>{t("ai_studio.describe_product_label")}</label>
          <button
            type="button"
            onClick={() => {
              setCopyContext("An artisanal brand selling hand-poured lavender and eucalyptus soy wax candles. We use only organic essential oils, wooden wicks, and recyclable amber glass jars. Good for relaxation, eco-friendly luxury.");
              setCopyType("headline");
              showToast(" " + t("toasts.sample_prompt_loaded"));
            }}
            style={{
              background: "#fafafa",
              color: "#18181b",
              border: "1.5px solid #d4d4d8",
              borderRadius: "8px",
              padding: "4px 10px",
              fontSize: "11px",
              fontWeight: "600",
              cursor: "pointer",
              transition: "all 0.2s"
            }}
          >
             {t("ai_studio.try_example")}
          </button>
        </div>
        <textarea
          className="ai-textarea"
          placeholder={t("ai_studio.copy_context_placeholder")}
          value={copyContext}
          onChange={(e) => setCopyContext(e.target.value)}
          rows={3}
        />
      </div>

      <div className="ai-form-group">
        <label className="ai-label">{t("ai_studio.copy_type_label")}</label>
        <div className="ai-style-grid">
          {[
            { id: "headline", label: t("ai_studio.copy_type_headline") },
            { id: "cta_button", label: t("ai_studio.copy_type_cta") },
            { id: "product_tagline", label: t("ai_studio.copy_type_tagline") },
            { id: "trust_badge", label: t("ai_studio.copy_type_trust") },
          ].map((s) => (
            <button
              type="button"
              key={s.id}
              className={`ai-style-btn${copyType === s.id ? " ai-style-btn--active" : ""}`}
              onClick={() => setCopyType(s.id)}
            >
              {s.label}
            </button>
          ))}
        </div>
      </div>

      <button type="button" className="ai-btn ai-btn--primary" onClick={runCopyGen} disabled={isLoading || !copyContext.trim()}>
        {isLoading ? <><span className="ai-spin" /> {t("ai_studio.writing_copy")}</> : <><span>✍️</span> {t("ai_studio.generate_copy_btn")}</>}
      </button>

      {copyVariations.length > 0 && (
        <div className="ai-result-box">
          <div className="ai-result-title"> 🎉 {t("ai_studio.copy_variations_title")}</div>
          <div className="ai-copy-grid">
            {copyVariations.map((v: any, i: number) => (
              <div key={i} className="ai-copy-card">
                <div className="ai-copy-tone">{v.tone}</div>
                <div className="ai-copy-text">"{v.text}"</div>
                <button
                  type="button"
                  className="ai-copy-use"
                  onClick={() => {
                    navigator.clipboard.writeText(v.text);
                    showToast(" " + t("toasts.code_copied"));
                  }}
                >
                  {t("common.copy")}
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Collapsible Copy History */}
      <details className="ai-history-details" style={{ marginTop: "24px", border: "1.5px solid #eef2eb", borderRadius: "12px", background: "#fff", overflow: "hidden" }}>
        <summary style={{ padding: "16px 20px", fontSize: "14.5px", fontWeight: "700", cursor: "pointer", background: "#f8fafc", userSelect: "none", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <span> 📚 {t("ai_studio.saved_copy_history")} ({generatedCopies.length})</span>
          <span style={{ fontSize: "12px", color: "#666666" }}>▼</span>
        </summary>
        <div style={{ padding: "20px", display: "flex", flexDirection: "column", gap: "12px", maxHeight: "400px", overflowY: "auto", borderTop: "1.5px solid #eef2eb" }}>
          {generatedCopies.length === 0 ? (
            <div style={{ textAlign: "center", color: "#666666", fontSize: "13px", padding: "20px" }}>
              {t("ai_studio.no_copy_history")}
            </div>
          ) : (
            generatedCopies.map((copy: any) => (
              <div key={copy.id} style={{ padding: "14px", border: "1px solid #eef2eb", borderRadius: "8px", background: "#f9fafb", position: "relative" }}>
                <div style={{ display: "flex", gap: "6px", alignItems: "center", marginBottom: "8px", flexWrap: "wrap" }}>
                  <span style={{ fontSize: "10px", fontWeight: "700", padding: "1px 6px", borderRadius: "10px", backgroundColor: "#fafafa", color: "#18181b", border: "1px solid #d4d4d8", textTransform: "uppercase" }}>
                    {copy.tone}
                  </span>
                  <span style={{ fontSize: "10px", fontWeight: "700", padding: "1px 6px", borderRadius: "10px", backgroundColor: "#f3f4f6", color: "#4b5563", border: "1px solid #e5e7eb", textTransform: "uppercase" }}>
                    {copy.copyType.replace("_", " ")}
                  </span>
                  <span style={{ fontSize: "11px", color: "#888888", marginLeft: "auto" }} suppressHydrationWarning>
                    {new Date(copy.createdAt).toLocaleDateString()}
                  </span>
                </div>
                <div style={{ fontSize: "13.5px", color: "#111111", lineHeight: "1.5", paddingRight: "70px", fontStyle: "italic" }}>
                  "{copy.text}"
                </div>
                <div style={{ fontSize: "11px", color: "#666666", marginTop: "6px", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                  <strong>{t("ai_studio.context_label")}:</strong> {copy.context}
                </div>
                <div style={{ display: "flex", gap: "6px", marginTop: "10px", justifyContent: "flex-end" }}>
                  <button
                    type="button"
                    className="ai-copy-btn"
                    style={{ padding: "4px 8px", fontSize: "11.5px" }}
                    onClick={() => {
                      navigator.clipboard.writeText(copy.text);
                      showToast(" " + t("toasts.code_copied"));
                    }}
                  >
                     {t("common.copy")}
                  </button>
                  <fetcher.Form method="POST" style={{ display: "inline" }}>
                    <input type="hidden" name="intent" value="delete_copy" />
                    <input type="hidden" name="id" value={copy.id} />
                    <button
                      type="submit"
                      className="ai-copy-btn"
                      style={{ padding: "4px 8px", fontSize: "11.5px", color: "#dc2626", borderColor: "#fca5a5", backgroundColor: "#fef2f2" }}
                      disabled={isLoading}
                    >
                      🗑️ {t("common.delete")}
                    </button>
                  </fetcher.Form>
                </div>
              </div>
            ))
          )}
        </div>
      </details>
    </div>
  );
}

