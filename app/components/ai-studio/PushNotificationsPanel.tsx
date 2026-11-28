import React from "react";
import { useTranslation } from "react-i18next";

interface PushNotificationsPanelProps {
  pushNotifResult: any;
  isLoading: boolean;
  runPushNotif: () => void;
  pushCampaignType: string;
  setPushCampaignType: (v: string) => void;
  pushDiscount: string;
  setPushDiscount: (v: string) => void;
  pushProductName: string;
  setPushProductName: (v: string) => void;
  pushTone: string;
  setPushTone: (v: string) => void;
  showToast: (msg: string, type?: "success" | "error") => void;
}

export function PushNotificationsPanel({
  pushNotifResult,
  isLoading,
  runPushNotif,
  pushCampaignType,
  setPushCampaignType,
  pushDiscount,
  setPushDiscount,
  pushProductName,
  setPushProductName,
  pushTone,
  setPushTone,
  showToast,
}: PushNotificationsPanelProps) {
  const { t } = useTranslation();

  return (
    <div className="ai-panel">
      <div className="ai-panel-header">
        <div>
          <div className="ai-panel-title">{t("ai_studio.push_notif.title")}</div>
          <div className="ai-panel-desc">
            {t("ai_studio.push_notif.desc")}
          </div>
        </div>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "16px" }}>
        <div className="ai-form-group">
          <label className="ai-label">{t("ai_studio.push_notif.campaign_type_label")}</label>
          <select
            className="ai-textarea"
            style={{ height: "46px", padding: "8px 12px", background: "#ffffff" }}
            value={pushCampaignType}
            onChange={(e) => setPushCampaignType(e.target.value)}
          >
            <option value="abandoned_cart">{t("ai_studio.push_notif.opt_abandoned_cart")}</option>
            <option value="flash_sale">{t("ai_studio.push_notif.opt_flash_sale")}</option>
            <option value="new_arrival">{t("ai_studio.push_notif.opt_new_arrival")}</option>
            <option value="back_in_stock">{t("ai_studio.push_notif.opt_back_in_stock")}</option>
            <option value="win_back">{t("ai_studio.push_notif.opt_win_back")}</option>
            <option value="loyalty_reward">{t("ai_studio.push_notif.opt_loyalty_reward")}</option>
          </select>
        </div>
        <div className="ai-form-group">
          <label className="ai-label">{t("ai_studio.push_notif.discount_label")}</label>
          <input
            type="text"
            className="ai-textarea"
            style={{ height: "46px", padding: "8px 12px" }}
            placeholder={t("ai_studio.push_notif.discount_placeholder")}
            value={pushDiscount}
            onChange={(e) => setPushDiscount(e.target.value)}
          />
        </div>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "16px", marginTop: "4px" }}>
        <div className="ai-form-group">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "4px" }}>
            <label className="ai-label" style={{ margin: 0 }}>{t("ai_studio.push_notif.product_name_label")}</label>
            <button
              type="button"
              onClick={() => {
                setPushProductName("Premium Leather Boots");
                setPushDiscount("25% OFF");
                setPushCampaignType("flash_sale");
                setPushTone("exclusive");
                showToast(t("ai_studio.push_notif.toast_example_loaded"));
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
              {t("ai_studio.push_notif.try_example")}
            </button>
          </div>
          <input
            type="text"
            className="ai-textarea"
            style={{ height: "46px", padding: "8px 12px" }}
            placeholder={t("ai_studio.push_notif.product_name_placeholder")}
            value={pushProductName}
            onChange={(e) => setPushProductName(e.target.value)}
          />
        </div>
        <div className="ai-form-group">
          <label className="ai-label">{t("ai_studio.push_notif.tone_label")}</label>
          <div style={{ display: "flex", gap: "6px" }}>
            {["urgent", "friendly", "exclusive", "curious"].map((tKey) => (
              <button
                key={tKey}
                type="button"
                className={`ai-style-btn${pushTone === tKey ? " ai-style-btn--active" : ""}`}
                style={{ flex: 1, padding: "8px 0", textTransform: "capitalize" }}
                onClick={() => setPushTone(tKey)}
              >
                {t(`ai_studio.push_notif.tone_${tKey}`)}
              </button>
            ))}
          </div>
        </div>
      </div>

      <button type="button" className="ai-btn ai-btn--primary" onClick={runPushNotif} disabled={isLoading}>
        {isLoading ? (
          <><span className="ai-spin" /> {t("ai_studio.push_notif.compiling")}</>
        ) : (
          <>{t("ai_studio.push_notif.submit_btn")}</>
        )}
      </button>

      {pushNotifResult && (
        <div className="ai-result-box">
          <div className="ai-result-title">{t("ai_studio.push_notif.results_title")}</div>

          <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
            {(pushNotifResult.notifications || []).map((notif: any, idx: number) => (
              <div key={idx} style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                {/* iOS Notification Card Mockup */}
                <div style={{ background: "rgba(255,255,255,0.95)", border: "1px solid #cbd5e1", borderRadius: "14px", padding: "12px 16px", width: "100%", maxWidth: "420px", display: "flex", flexDirection: "column", fontFamily: "-apple-system, BlinkMacSystemFont, sans-serif" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: "11px", color: "#8e8e93", textTransform: "uppercase", letterSpacing: "0.5px" }}>
                    <div style={{ display: "flex", gap: "6px", alignItems: "center" }}>
                      <span style={{ fontWeight: "700" }}>{t("ai_studio.push_notif.store_app")}</span>
                    </div>
                    <span>{t("ai_studio.push_notif.now")}</span>
                  </div>
                  <div style={{ fontSize: "14px", fontWeight: "700", color: "#000000", marginTop: "4px" }}>
                    {notif.emoji} {notif.title}
                  </div>
                  <div style={{ fontSize: "13px", color: "#333", marginTop: "2px", lineHeight: "1.4" }}>
                    {notif.body}
                  </div>
                  {notif.cta_label && (
                    <div style={{ alignSelf: "flex-end", marginTop: "8px", background: "#e5e5ea", color: "#18181b", fontWeight: "700", fontSize: "11.5px", padding: "4px 12px", borderRadius: "6px" }}>
                      {notif.cta_label}
                    </div>
                  )}
                </div>

                {/* Character limit checks & helpers */}
                <div style={{ display: "flex", gap: "12px", alignItems: "center", fontSize: "11.5px", color: "#64748b" }}>
                  <span>{t("ai_studio.push_notif.title_limit", { count: notif.title?.length || 0 })}</span>
                  <span>{t("ai_studio.push_notif.body_limit", { count: notif.body?.length || 0 })}</span>
                  <span style={{ textTransform: "uppercase", fontWeight: "700", color: "#18181b", background: "#fafafa", border: "1px solid #d4d4d8", padding: "1px 6px", borderRadius: "3px" }}>
                    {t("ai_studio.push_notif.tone_angle", { tone: notif.tone })}
                  </span>
                  <button
                    type="button"
                    className="ai-copy-btn"
                    style={{ padding: "2px 8px", fontSize: "10px", marginLeft: "auto" }}
                    onClick={() => {
                      navigator.clipboard.writeText(`${notif.title}\n${notif.body}`);
                      showToast(t("ai_studio.push_notif.toast_copied"));
                    }}
                  >
                    {t("ai_studio.push_notif.copy_notification")}
                  </button>
                </div>
                <p style={{ fontSize: "11px", color: "#475569", margin: "0 0 8px 0", fontStyle: "italic" }}>
                  <strong>{t("ai_studio.push_notif.why_label")}</strong> {notif.why_effective}
                </p>
              </div>
            ))}
          </div>

          {pushNotifResult.best_send_time && (
            <div className="ai-brand-summary" style={{ borderLeft: "4px solid #18181b", background: "#fafafa", marginTop: "8px" }}>
              <strong>{t("ai_studio.push_notif.recommended_schedule")}</strong> {pushNotifResult.best_send_time}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
