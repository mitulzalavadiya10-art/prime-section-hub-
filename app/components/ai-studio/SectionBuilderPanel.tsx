import React from "react";
import { useTranslation } from "react-i18next";

interface SectionBuilderPanelProps {
  hasGrowthAccess: boolean;
  isLoading: boolean;
  activeTab: string;
  liquidPrompt: string;
  setLiquidPrompt: (v: string) => void;
  liquidStyle: string;
  setLiquidStyle: (v: string) => void;
  runLiquidGen: () => void;
  generatedLiquid: string;
  setGeneratedLiquid: (v: string) => void;
  setInjectedSectionName: (v: string) => void;
  setShowPreviewModal: (v: boolean) => void;
  setShowConfirmModal: (v: boolean) => void;
  injectResult: string;
  aiSections: any[];
  navigate: (path: string) => void;
  showToast: (msg: string, type?: "success" | "error") => void;
  fetcher: any;
}

export function SectionBuilderPanel({
  hasGrowthAccess,
  isLoading,
  activeTab,
  liquidPrompt,
  setLiquidPrompt,
  liquidStyle,
  setLiquidStyle,
  runLiquidGen,
  generatedLiquid,
  setGeneratedLiquid,
  setInjectedSectionName,
  setShowPreviewModal,
  setShowConfirmModal,
  injectResult,
  aiSections,
  navigate,
  showToast,
  fetcher,
}: SectionBuilderPanelProps) {
  const { t } = useTranslation();

  return (
    <div className="ai-panel">
      <div className="ai-panel-header">
        <div className="ai-panel-icon">⚙️</div>
        <div>
          <div className="ai-panel-title">{t("ai_studio.section_builder_title")}</div>
          <div className="ai-panel-desc">
            {t("ai_studio.section_builder_desc")}
          </div>
        </div>
      </div>

      {/* Coming Soon Notice Banner */}
      <div style={{
        background: "linear-gradient(135deg, #eff6ff 0%, #dbeafe 100%)",
        border: "1.5px solid #93c5fd",
        borderRadius: "12px",
        padding: "12px 16px",
        marginBottom: "16px",
        display: "flex",
        alignItems: "center",
        gap: "12px",
        color: "#1e40af",
        fontSize: "13px",
        fontWeight: "600"
      }}>
        <span style={{ fontSize: "18px" }}>🚀</span>
        <div>
          <strong>Coming Soon:</strong> This feature is under active development and will be launching in an upcoming update!
        </div>
      </div>

      {/* How to use Guide */}
      <div className="ai-guide-card">
        <div className="ai-guide-title"> 📖 {t("ai_studio.how_to_use")}</div>
        <div className="ai-guide-steps">
          <div className="ai-guide-step">
            <span>1.</span>
            <span>{t("ai_studio.guide_step1_prefix")} <strong>{t("ai_studio.guide_step1_bold")}</strong> {t("ai_studio.guide_step1_suffix")}</span>
          </div>
          <div className="ai-guide-step">
            <span>2.</span>
            <span>{t("ai_studio.guide_step2")}</span>
          </div>
          <div className="ai-guide-step">
            <span>3.</span>
            <span>{t("ai_studio.guide_step3_prefix")} <strong>{t("ai_studio.generate_liquid_btn")}</strong>. {t("ai_studio.guide_step3_suffix")}</span>
          </div>
        </div>
      </div>

      <div className="ai-form-group">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "4px" }}>
          <label className="ai-label" style={{ margin: 0 }}>{t("ai_studio.describe_label")}</label>
          <button
            type="button"
            onClick={() => {
              setLiquidPrompt("A clean feature split section with a high-resolution product image on the left, and a call-to-action panel on the right. On the right, include a small text badge 'BEST SELLER', a bold heading 'Elevate Your Everyday Comfort', a light paragraph highlighting benefits, and a dark rounded button 'Shop Lavender Soap' that expands on hover.");
              setLiquidStyle("luxury");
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
          placeholder={t("ai_studio.textarea_placeholder")}
          value={liquidPrompt}
          onChange={(e) => setLiquidPrompt(e.target.value)}
          rows={4}
        />
      </div>

      <div className="ai-form-group">
        <label className="ai-label">{t("ai_studio.style_pref")}</label>
        <div className="ai-style-grid">
          {[
            { id: "minimal", label: t("ai_studio.style_minimal"), icon: "◽" },
            { id: "bold", label: t("ai_studio.style_bold"), icon: "⚡" },
            { id: "luxury", label: t("ai_studio.style_luxury"), icon: "✨" },
            { id: "editorial", label: t("ai_studio.style_editorial"), icon: "📰" },
          ].map((s) => (
            <button
              type="button"
              key={s.id}
              className={`ai-style-btn${liquidStyle === s.id ? " ai-style-btn--active" : ""}`}
              onClick={() => setLiquidStyle(s.id)}
            >
              {s.icon} {s.label}
            </button>
          ))}
        </div>
      </div>

      <button type="button" className="ai-btn ai-btn--primary" onClick={runLiquidGen} disabled={isLoading || !liquidPrompt.trim()}>
        {isLoading && activeTab === "liquid" ? (
          <><span className="ai-spin" /> {t("ai_studio.generating_section")}</>
        ) : (
          <><span>⚡</span> {t("ai_studio.generate_liquid_btn")}</>
        )}
      </button>

      {generatedLiquid && (
        <div className="ai-result-box">
          <div className="ai-result-header">
            <div className="ai-result-title"> 🎉 {t("ai_studio.section_generated")}</div>
            <div style={{ display: "flex", gap: "8px" }}>
              <button type="button" className="ai-copy-btn" onClick={() => setShowPreviewModal(true)}>
                 {t("ai_studio.inspect_code")}
              </button>
              <button type="button" className="ai-copy-btn" onClick={() => { navigator.clipboard.writeText(generatedLiquid); showToast(" " + t("toasts.code_copied")); }}>
                 {t("common.copy")}
              </button>
            </div>
          </div>
          <div className="ai-inject-section">
            <button type="button" className="ai-btn ai-btn--inject" onClick={() => setShowConfirmModal(true)}>
               {t("ai_studio.inject_theme")}
            </button>
            {injectResult && <div className="ai-inject-success"> ✅ {injectResult}</div>}
          </div>
        </div>
      )}

      {/* List of Custom Injected Sections */}
      <div style={{ marginTop: "40px", borderTop: "1px solid #e2e8f0", paddingTop: "30px" }}>
        <h3 style={{ fontSize: "16px", fontWeight: "700", color: "#111111", marginBottom: "8px", display: "flex", alignItems: "center", gap: "8px" }}>
          <span>📦</span> {t("ai_studio.your_generated_sections")} ({aiSections.filter((s: any) => !s.isDefault).length})
        </h3>
        <p style={{ fontSize: "13px", color: "#666666", marginBottom: "16px" }}>
          {t("ai_studio.manage_custom_sections_desc")}
        </p>

        {aiSections.filter((s: any) => !s.isDefault).length === 0 ? (
          <div style={{ textAlign: "center", padding: "30px 20px", background: "#f8fafc", borderRadius: "12px", border: "1.5px dashed #e2e8f0" }}>
            <span style={{ fontSize: "36px" }}>🎨</span>
            <div style={{ fontSize: "14px", fontWeight: "600", marginTop: "8px", color: "#475569" }}>{t("ai_studio.no_generated_sections")}</div>
          </div>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
            {aiSections.filter((s: any) => !s.isDefault).map((sec: any) => {
              const isInstalled = sec.isInstalled;
              return (
                <div key={sec.filename} className="ai-color-chip" style={{ justifyContent: "space-between", padding: "12px 16px", display: "flex", alignItems: "center", background: "#f8fafc", border: "1px solid #e2e8f0", borderRadius: "10px" }}>
                  <div style={{ display: "flex", alignItems: "center" }}>
                    {sec.previewImage ? (
                      <img src={sec.previewImage} alt={sec.name} style={{ width: "64px", height: "48px", objectFit: "cover", borderRadius: "8px", border: "1.5px solid #cbd5e1", marginRight: "14px", flexShrink: 0 }} />
                    ) : (
                      <div style={{ width: "64px", height: "48px", background: "#e2e8f0", border: "1.5px dashed #cbd5e1", borderRadius: "8px", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "16px", marginRight: "14px", color: "#64748b", flexShrink: 0 }}>
                        🖼️
                      </div>
                    )}
                    <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
                      <div style={{ display: "flex", gap: "8px", alignItems: "center", flexWrap: "wrap" }}>
                        <span style={{ fontSize: "13.5px", fontWeight: "700", color: "#111111" }}>
                          {sec.name}
                        </span>
                        <span className={isInstalled ? "ai-toast--success" : "ai-toast--error"} style={{ fontSize: "9.5px", fontWeight: "700", padding: "1px 6px", borderRadius: "10px", position: "static", border: "1px solid", boxShadow: "none" }}>
                          {isInstalled ? t("common.installed") : t("common.not_installed")}
                        </span>
                      </div>
                      <span style={{ fontSize: "11px", color: "#666666" }}>
                        File: <code>{sec.filename}</code>
                      </span>
                    </div>
                  </div>

                  <div style={{ display: "flex", gap: "6px" }}>
                    <button
                      type="button"
                      className="ai-copy-btn"
                      style={{ padding: "4px 10px", fontSize: "11.5px" }}
                      onClick={() => {
                        setGeneratedLiquid(sec.content);
                        setInjectedSectionName(sec.filename);
                        setShowPreviewModal(true);
                      }}
                    >
                       {t("common.view")}
                    </button>

                    <fetcher.Form method="POST" style={{ display: "inline" }}>
                      <input type="hidden" name="intent" value="toggle_ai_install" />
                      <input type="hidden" name="filename" value={sec.filename} />
                      <input type="hidden" name="isInstalled" value={String(isInstalled)} />
                      <button
                        type="submit"
                        className="ai-copy-btn"
                        style={{
                          padding: "4px 10px",
                          fontSize: "11.5px",
                          backgroundColor: isInstalled ? "#fee2e2" : "#f4f4f5",
                          color: isInstalled ? "#dc2626" : "#000000",
                          borderColor: isInstalled ? "#fca5a5" : "#e4e4e7",
                        }}
                        disabled={isLoading}
                      >
                        {isInstalled ? " " + t("common.uninstall") : " " + t("common.install")}
                      </button>
                    </fetcher.Form>

                    <fetcher.Form
                      method="POST"
                      style={{ display: "inline" }}
                      onSubmit={(e: any) => {
                        if (!confirm(t("ai_studio.confirm_delete", { name: sec.name }))) {
                          e.preventDefault();
                        }
                      }}
                    >
                      <input type="hidden" name="intent" value="delete_ai_section" />
                      <input type="hidden" name="filename" value={sec.filename} />
                      <button
                        type="submit"
                        className="ai-copy-btn"
                        style={{
                          padding: "4px 10px",
                          fontSize: "11.5px",
                          backgroundColor: "#f9fafb",
                          color: "#dc2626",
                          borderColor: "#e5e7eb",
                        }}
                        disabled={isLoading}
                      >
                        🗑️ {t("common.delete")}
                      </button>
                    </fetcher.Form>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

