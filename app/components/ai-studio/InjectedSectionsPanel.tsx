import React from "react";
import { useTranslation } from "react-i18next";

interface InjectedSectionsPanelProps {
  totalSizeKB: number;
  userAiSections: any[];
  isLoading: boolean;
  setGeneratedLiquid: (v: string) => void;
  setInjectedSectionName: (v: string) => void;
  setShowPreviewModal: (v: boolean) => void;
  fetcher: any;
}

export function InjectedSectionsPanel({
  totalSizeKB,
  userAiSections,
  isLoading,
  setGeneratedLiquid,
  setInjectedSectionName,
  setShowPreviewModal,
  fetcher,
}: InjectedSectionsPanelProps) {
  const { t } = useTranslation();

  return (
    <div className="ai-panel">
      <div className="ai-panel-header">
        <div className="ai-panel-icon">🛠️</div>
        <div>
          <div className="ai-panel-title">{t("ai_studio.injected_sections_title")}</div>
          <div className="ai-panel-desc">
            {t("ai_studio.injected_sections_desc")}
          </div>
        </div>
      </div>

      {/* Size limitation meter */}
      <div style={{ background: "#f8fafc", border: "1.5px solid #e2e8f0", borderRadius: "12px", padding: "16px 20px", marginBottom: "8px" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "8px" }}>
          <span style={{ fontSize: "13.5px", fontWeight: "700", color: "#111111" }}>{t("ai_studio.extension_size_limit")}</span>
          <span style={{ fontSize: "13.5px", fontWeight: "700", color: totalSizeKB > 100 ? "#dc2626" : "#000000" }}>
            {totalSizeKB} KB / 100 KB
          </span>
        </div>
        <div style={{ width: "100%", height: "8px", background: "#e2e8f0", borderRadius: "4px", overflow: "hidden" }}>
          <div style={{ width: `${Math.min(totalSizeKB, 100)}%`, height: "100%", background: totalSizeKB > 100 ? "#dc2626" : "linear-gradient(90deg, #18181b, #000000)", borderRadius: "4px" }} />
        </div>
        {totalSizeKB > 95 && (
          <div style={{ marginTop: "12px", background: totalSizeKB > 100 ? "#fef2f2" : "#fffbeb", border: `1px solid ${totalSizeKB > 100 ? "#fca5a5" : "#fde047"}`, borderRadius: "8px", padding: "10px 14px", fontSize: "12.5px", color: totalSizeKB > 100 ? "#991b1b" : "#854d0e", display: "flex", gap: "8px" }}>
            <span>⚠️</span>
            <span>
              {totalSizeKB > 100 
                ? t("ai_studio.size_exceeded_warning")
                : t("ai_studio.size_approaching_warning")}
            </span>
          </div>
        )}
      </div>

      {userAiSections.length === 0 ? (
        <div className="ai-result-box" style={{ textAlign: "center", padding: "40px 20px" }}>
          <span style={{ fontSize: "48px" }}>🎨</span>
          <div style={{ fontSize: "16px", fontWeight: "700", marginTop: "12px", color: "#111111" }}>{t("ai_studio.no_custom_sections_found")}</div>
          <div style={{ fontSize: "13px", color: "#666666", marginTop: "4px" }}>{t("ai_studio.no_custom_sections_sub")}</div>
        </div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
          {userAiSections.map((sec: any) => {
            const isInstalled = sec.isInstalled;
            return (
              <div key={sec.filename} className="ai-color-chip" style={{ justifyContent: "space-between", padding: "16px 20px", display: "flex", alignItems: "center" }}>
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
                      <span style={{ fontSize: "14px", fontWeight: "700", color: "#111111" }}>
                        {sec.name}
                      </span>
                      <span style={{ fontSize: "10px", fontWeight: "700", padding: "1px 6px", borderRadius: "10px", backgroundColor: sec.isDefault ? "#f3f4f6" : "#fafafa", color: sec.isDefault ? "#4b5563" : "#18181b", border: "1px solid", borderColor: sec.isDefault ? "#e5e7eb" : "#d4d4d8" }}>
                        {sec.isDefault ? t("ai_studio.default_badge") : "AI"}
                      </span>
                      <span className={isInstalled ? "ai-toast--success" : "ai-toast--error"} style={{ fontSize: "10px", fontWeight: "700", padding: "1px 6px", borderRadius: "10px", position: "static", border: "1px solid", boxShadow: "none" }}>
                        {isInstalled ? t("common.installed") : t("common.not_installed")}
                      </span>
                    </div>
                    <span style={{ fontSize: "11.5px", color: "#666666" }}>
                      File: <code>{sec.filename}</code>
                    </span>
                  </div>
                </div>

                <div style={{ display: "flex", gap: "8px" }}>
                  {/* Inspect Code Button */}
                  <button
                    type="button"
                    className="ai-copy-btn"
                    style={{ padding: "6px 12px", fontSize: "12px" }}
                    onClick={() => {
                      setGeneratedLiquid(sec.content);
                      setInjectedSectionName(sec.filename);
                      setShowPreviewModal(true);
                    }}
                  >
                     {t("ai_studio.view_code")}
                  </button>

                  {/* Install/Uninstall Toggle Button */}
                  <fetcher.Form method="POST" style={{ display: "inline" }}>
                    <input type="hidden" name="intent" value="toggle_ai_install" />
                    <input type="hidden" name="filename" value={sec.filename} />
                    <input type="hidden" name="isInstalled" value={String(isInstalled)} />
                    <button
                      type="submit"
                      className="ai-copy-btn"
                      style={{
                        padding: "6px 12px",
                        fontSize: "12px",
                        backgroundColor: isInstalled ? "#fee2e2" : "#f4f4f5",
                        color: isInstalled ? "#dc2626" : "#000000",
                        borderColor: isInstalled ? "#fca5a5" : "#e4e4e7",
                      }}
                      disabled={isLoading}
                    >
                      {isInstalled ? " " + t("common.uninstall") : " " + t("common.install")}
                    </button>
                  </fetcher.Form>

                  {/* Delete Button (Only for custom AI Sections) */}
                  {!sec.isDefault && (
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
                          padding: "6px 12px",
                          fontSize: "12px",
                          backgroundColor: "#f9fafb",
                          color: "#dc2626",
                          borderColor: "#e5e7eb",
                        }}
                        disabled={isLoading}
                      >
                        🗑️ {t("common.delete")}
                      </button>
                    </fetcher.Form>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

