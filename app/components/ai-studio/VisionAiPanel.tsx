import React from "react";
import { useTranslation } from "react-i18next";

interface VisionAiPanelProps {
  hasGrowthAccess: boolean;
  isLoading: boolean;
  activeTab: string;
  uploadedImage: any;
  handleImageUpload: (e: React.ChangeEvent<HTMLInputElement>) => void;
  fileInputRef: any;
  visionDescription: string;
  setVisionDescription: (v: string) => void;
  runImageToLayout: () => void;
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

export function VisionAiPanel({
  hasGrowthAccess,
  isLoading,
  activeTab,
  uploadedImage,
  handleImageUpload,
  fileInputRef,
  visionDescription,
  setVisionDescription,
  runImageToLayout,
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
}: VisionAiPanelProps) {
  const { t } = useTranslation();

  return (
    <div className="ai-panel">
      <div className="ai-panel-header">
        <div>
          <div className="ai-panel-title">{t("ai_studio.vision.title")}</div>
          <div className="ai-panel-desc">
            {t("ai_studio.vision.desc")}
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
        <div className="ai-guide-title">{t("ai_studio.vision.guide_title")}</div>
        <div className="ai-guide-steps">
          <div className="ai-guide-step">
            <span>1.</span>
            <span>{t("ai_studio.vision.step1")}</span>
          </div>
          <div className="ai-guide-step">
            <span>2.</span>
            <span>{t("ai_studio.vision.step2")}</span>
          </div>
          <div className="ai-guide-step">
            <span>3.</span>
            <span>{t("ai_studio.vision.step3")}</span>
          </div>
        </div>
      </div>

      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        onChange={handleImageUpload}
        style={{ display: "none" }}
      />

      <div
        className={`ai-dropzone${uploadedImage ? " ai-dropzone--has-image" : ""}`}
        onClick={() => fileInputRef.current?.click()}
      >
        {uploadedImage ? (
          <>
            <img src={uploadedImage.preview} alt="Preview" className="ai-preview-img" />
            <div className="ai-dropzone-overlay"><span>{t("ai_studio.vision.change_image")}</span></div>
          </>
        ) : (
          <>
            <div className="ai-dropzone-text">{t("ai_studio.vision.upload_text")}</div>
            <div className="ai-dropzone-sub">{t("ai_studio.vision.upload_sub")}</div>
          </>
        )}
      </div>

      <div className="ai-form-group" style={{ marginTop: "16px", marginBottom: "16px" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "4px" }}>
          <label className="ai-label" style={{ margin: 0 }}>{t("ai_studio.vision.instructions_label")}</label>
          <button
            type="button"
            onClick={() => {
              setVisionDescription("Replicate this exact UI layout but modify it to match a premium dark luxury watch brand. Change backgrounds to dark charcoal (#121212) and configure the fonts to use Playfair Display. The button should have gold text and a thin gold border.");
              showToast(t("ai_studio.vision.toast_example_loaded"));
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
            {t("ai_studio.vision.try_example")}
          </button>
        </div>
        <textarea
          className="ai-textarea"
          placeholder={t("ai_studio.vision.instructions_placeholder")}
          value={visionDescription}
          onChange={(e) => setVisionDescription(e.target.value)}
          rows={3}
        />
      </div>

      <button type="button" className="ai-btn ai-btn--primary" onClick={runImageToLayout} disabled={isLoading || !uploadedImage}>
        {isLoading && activeTab === "vision" ? (
          <><span className="ai-spin" /> {t("ai_studio.vision.analyzing")}</>
        ) : (
          t("ai_studio.vision.submit_btn")
        )}
      </button>

      {generatedLiquid && (
        <div className="ai-result-box">
          <div className="ai-result-header">
            <div className="ai-result-title">{t("ai_studio.vision.results_title")}</div>
            <div style={{ display: "flex", gap: "8px" }}>
              <button type="button" className="ai-copy-btn" onClick={() => setShowPreviewModal(true)}>
                {t("ai_studio.vision.inspect_code")}
              </button>
              <button type="button" className="ai-copy-btn" onClick={() => { navigator.clipboard.writeText(generatedLiquid); showToast(t("ai_studio.vision.toast_copied")); }}>
                {t("ai_studio.vision.copy_code")}
              </button>
            </div>
          </div>
          <div className="ai-inject-section">
            <button type="button" className="ai-btn ai-btn--inject" onClick={() => setShowConfirmModal(true)}>
              {t("ai_studio.vision.inject_btn")}
            </button>
            {injectResult && <div className="ai-inject-success"> {injectResult}</div>}
          </div>
        </div>
      )}

      {/* List of Custom Injected Sections for Vision AI Tab */}
      <div style={{ marginTop: "40px", borderTop: "1px solid #e2e8f0", paddingTop: "30px" }}>
        <h3 style={{ fontSize: "16px", fontWeight: "700", color: "#111111", marginBottom: "8px", display: "flex", alignItems: "center", gap: "8px" }}>
          {t("ai_studio.vision.generated_sections_title", { count: aiSections.filter((s: any) => !s.isDefault).length })}
        </h3>
        <p style={{ fontSize: "13px", color: "#666666", marginBottom: "16px" }}>
          {t("ai_studio.vision.generated_sections_desc")}
        </p>

        {aiSections.filter((s: any) => !s.isDefault).length === 0 ? (
          <div style={{ textAlign: "center", padding: "30px 20px", background: "#f8fafc", borderRadius: "12px", border: "1.5px dashed #e2e8f0" }}>
            <div style={{ fontSize: "14px", fontWeight: "600", marginTop: "8px", color: "#475569" }}>
              {t("ai_studio.vision.empty_sections")}
            </div>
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
                      <div style={{ width: "64px", height: "48px", background: "#e2e8f0", border: "1.5px dashed #cbd5e1", borderRadius: "8px", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "16px", marginRight: "14px", color: "#64748b", flexShrink: 0 }} />
                    )}
                    <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
                      <div style={{ display: "flex", gap: "8px", alignItems: "center", flexWrap: "wrap" }}>
                        <span style={{ fontSize: "13.5px", fontWeight: "700", color: "#111111" }}>
                          {sec.name}
                        </span>
                        <span className={isInstalled ? "ai-toast--success" : "ai-toast--error"} style={{ fontSize: "9.5px", fontWeight: "700", padding: "1px 6px", borderRadius: "10px", position: "static", border: "1px solid", boxShadow: "none" }}>
                          {isInstalled ? t("ai_studio.vision.installed") : t("ai_studio.vision.not_installed")}
                        </span>
                      </div>
                      <span style={{ fontSize: "11px", color: "#666666" }}>
                        {t("ai_studio.vision.file_label")} <code>{sec.filename}</code>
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
                      {t("ai_studio.vision.view")}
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
                        {isInstalled ? t("ai_studio.vision.uninstall") : t("ai_studio.vision.install")}
                      </button>
                    </fetcher.Form>

                    <fetcher.Form
                      method="POST"
                      style={{ display: "inline" }}
                      onSubmit={(e: any) => {
                        if (!confirm(t("ai_studio.vision.delete_confirm", { name: sec.name }))) {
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
                        {t("ai_studio.vision.delete")}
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
