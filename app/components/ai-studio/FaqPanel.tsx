import React from "react";
import { useNavigate } from "react-router";
import { useTranslation } from "react-i18next";

interface FaqPanelProps {
  faqResult: any;
  isLoading: boolean;
  runFaqGen: () => void;
  faqInput: string;
  setFaqInput: (v: string) => void;
  faqTone: string;
  setFaqTone: (v: string) => void;
  faqCount: string;
  setFaqCount: (v: string) => void;
  setLiquidPrompt: (v: string) => void;
  setActiveTab: (t: any) => void;
  showToast: (msg: string, type?: "success" | "error") => void;
}

export function FaqPanel({
  faqResult,
  isLoading,
  runFaqGen,
  faqInput,
  setFaqInput,
  faqTone,
  setFaqTone,
  faqCount,
  setFaqCount,
  setLiquidPrompt,
  setActiveTab,
  showToast,
}: FaqPanelProps) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [showVideo, setShowVideo] = React.useState(false);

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
              src="https://www.youtube.com/embed/xtGEvdR5ukY?autoplay=1"
              title={t("ai_studio.faq_title")}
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
          <div className="ai-panel-icon">❓</div>
          <div>
            <div className="ai-panel-title">{t("ai_studio.faq_title")}</div>
            <div className="ai-panel-desc">
              {t("ai_studio.faq_desc")}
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

      <div className="ai-form-group">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "4px" }}>
          <label className="ai-label" style={{ margin: 0 }}>{t("ai_studio.describe_faq_label")}</label>
          <button
            type="button"
            onClick={() => {
              setFaqInput("A fast-shipping store selling premium wireless noise-canceling headphones. Ships in 2 days. 30-day money-back guarantee. Includes travel case and charging cables. 12-month warranty included.");
              setFaqTone("friendly");
              setFaqCount("6");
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
          placeholder={t("ai_studio.faq_input_placeholder")}
          value={faqInput}
          onChange={(e) => setFaqInput(e.target.value)}
          rows={3}
        />
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "16px", marginTop: "4px" }}>
        <div className="ai-form-group">
          <label className="ai-label">{t("ai_studio.tone_of_voice")}</label>
          <div style={{ display: "flex", gap: "6px" }}>
            {["friendly", "professional", "luxury"].map((tKey) => (
              <button
                key={tKey}
                type="button"
                className={`ai-style-btn${faqTone === tKey ? " ai-style-btn--active" : ""}`}
                style={{ flex: 1, padding: "8px 0", textTransform: "capitalize" }}
                onClick={() => setFaqTone(tKey)}
              >
                {tKey}
              </button>
            ))}
          </div>
        </div>
        <div className="ai-form-group">
          <label className="ai-label">{t("ai_studio.faq_count_label")}: {faqCount}</label>
          <input
            type="range"
            min="5"
            max="12"
            step="1"
            style={{ accentColor: "#000000", margin: "12px 0" }}
            value={faqCount}
            onChange={(e) => setFaqCount(e.target.value)}
          />
        </div>
      </div>

      <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
        <button type="button" className="ai-btn ai-btn--primary" onClick={runFaqGen} disabled={isLoading}>
          {isLoading ? (
            <><span className="ai-spin" /> {t("ai_studio.answering_inquiries")}</>
          ) : (
            <><span>❓</span> {t("ai_studio.generate_faqs_btn")}</>
          )}
        </button>

        {!faqResult && (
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
              navigate("/app/sections?search=faq");
            }}
          >
            {t("ai_studio.browse_premade_faqs")} ↗
          </button>
        )}
      </div>

      {faqResult && (
        <div className="ai-result-box">
          <div className="ai-result-header">
            <div className="ai-result-title"> ❓ {t("ai_studio.faq_list_title")}</div>
            <span className="ai-copy-tone" style={{ margin: 0 }}>
              {faqResult.estimated_support_reduction || "Reduces customer tickets"}
            </span>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
            {(faqResult.faqs || []).map((faq: any, i: number) => (
              <details
                key={i}
                style={{ background: "#ffffff", border: "1px solid #cbd5e1", borderRadius: "10px", overflow: "hidden" }}
              >
                <summary style={{ padding: "14px 16px", fontWeight: "700", cursor: "pointer", fontSize: "13.5px", userSelect: "none", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <div style={{ display: "flex", gap: "10px", alignItems: "center" }}>
                    <span style={{ fontSize: "9.5px", fontWeight: "800", padding: "1px 6px", borderRadius: "999px", background: "#f4f4f5", color: "#000000", border: "1.5px solid #e4e4e7" }}>
                      {faq.category}
                    </span>
                    <span>{faq.question}</span>
                  </div>
                  <span style={{ fontSize: "11px", color: "#666" }}>▼</span>
                </summary>
                <div style={{ padding: "14px 16px", borderTop: "1px solid #e2e8f0", fontSize: "13px", color: "#475569", lineHeight: "1.6" }}>
                  <p style={{ margin: "0 0 10px 0" }}>{faq.answer}</p>
                  <button
                    type="button"
                    className="ai-copy-btn"
                    style={{ padding: "3px 8px", fontSize: "10.5px" }}
                    onClick={() => {
                      navigator.clipboard.writeText(`Q: ${faq.question}\nA: ${faq.answer}`);
                      showToast(" " + t("toasts.code_copied"));
                    }}
                  >
                     {t("common.copy")}
                  </button>
                </div>
              </details>
            ))}
          </div>

          <div style={{ display: "flex", gap: "10px", marginTop: "8px" }}>
            <button
              type="button"
              className="ai-copy-btn"
              style={{ flex: 1, padding: "10px 0", textAlign: "center" }}
              onClick={() => {
                const text = (faqResult.faqs || []).map((f: any) => `Q: ${f.question}\nA: ${f.answer}`).join("\n\n");
                navigator.clipboard.writeText(text);
                showToast(" " + t("toasts.code_copied"));
              }}
            >
               {t("ai_studio.copy_all_faqs")}
            </button>
            <button
              type="button"
              className="ai-btn ai-btn--inject"
              style={{ flex: 1.5, background: "linear-gradient(135deg, #18181b, #000000)", boxShadow: "none" }}
              onClick={() => {
                const list = (faqResult.faqs || []).map((f: any) => `{"question":"${f.question.replace(/"/g, '\\"')}", "answer":"${f.answer.replace(/"/g, '\\"')}"}`).join(",");
                const promptText = `Generate a fully functional accordian style FAQ liquid section displaying these questions and answers: [${list}]. Include customizable schema colors for header and background.`;
                setLiquidPrompt(promptText);
                setActiveTab("liquid");
                showToast(" " + t("toasts.copied_recommendation"));
              }}
            >
               ⚡ {t("ai_studio.create_faq_accordion_btn")}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

