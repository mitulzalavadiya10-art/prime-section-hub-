import { useState, useEffect, useMemo } from "react";
import errorLottieJson from "../assets/lottie/404-lottie.json";
import { useTranslation } from "react-i18next";

export interface AppErrorPageProps {
  title?: string;
  message?: string;
  type?: "offline" | "error" | "404";
  error?: any;
  isInline?: boolean;
  onRetry?: () => void;
}

export default function AppErrorPage({
  title,
  message,
  type = "error",
  error,
  isInline = false,
  onRetry,
}: AppErrorPageProps) {
  const { t } = useTranslation();
  const [Lottie, setLottie] = useState<any>(null);
  const [showDetails, setShowDetails] = useState<boolean>(false);
  const [copied, setCopied] = useState<boolean>(false);

  // Extract raw error message and stack
  const rawMessage = useMemo(() => {
    if (message) return message;
    if (!error) return "";
    if (error instanceof Error) return error.message;
    if (typeof error === "string") return error;
    if (error.statusText) return `${error.status || ""} ${error.statusText}`.trim();
    if (error.data?.message) return error.data.message;
    if (typeof error.data === "string") return error.data;
    try {
      return JSON.stringify(error);
    } catch {
      return String(error);
    }
  }, [message, error]);

  const rawStack = useMemo(() => {
    if (!error) return "";
    if (error instanceof Error && error.stack) return error.stack;
    if (error.stack) return String(error.stack);
    return "";
  }, [error]);

  const is404 =
    type === "404" ||
    (error && typeof error === "object" && "status" in error && error.status === 404) ||
    rawMessage.toLowerCase().includes("404") ||
    rawMessage.toLowerCase().includes("not found");

  const isTunnelError =
    rawMessage.includes("530") ||
    rawMessage.includes("524") ||
    rawMessage.includes("504") ||
    rawMessage.includes("502") ||
    rawMessage.includes("503") ||
    rawMessage.toLowerCase().includes("timeout") ||
    rawMessage.toLowerCase().includes("trycloudflare") ||
    rawMessage.includes("fetchAndApplyManifestPatches") ||
    rawMessage.includes("Failed to fetch dynamically imported module") ||
    rawMessage.includes("Failed to fetch") ||
    rawMessage.includes("Failed to load module") ||
    rawMessage.includes("NetworkError") ||
    rawMessage.includes("ERR_CONNECTION") ||
    rawMessage.includes("Load failed") ||
    rawStack.includes("Failed to fetch dynamically imported module");

  const isDbError =
    rawMessage.includes("P1001") ||
    rawMessage.includes("P1008") ||
    rawMessage.includes("P2024") ||
    rawMessage.includes("database server") ||
    rawMessage.includes("connection pool") ||
    rawMessage.includes("Neon") ||
    rawMessage.includes("Can't reach database");

  const isOffline =
    type === "offline" ||
    (typeof navigator !== "undefined" && !navigator.onLine);

  // Load Lottie only for 404 to avoid wasting memory or showing 404 for general errors
  useEffect(() => {
    if (!is404) return;
    let mounted = true;
    import("lottie-react")
      .then((mod) => {
        if (mounted) setLottie(() => mod.default);
      })
      .catch((err) => {
        console.warn("Lottie loader skipped:", err);
      });
    return () => {
      mounted = false;
    };
  }, [is404]);

  const handleReload = () => {
    if (onRetry) {
      onRetry();
    } else if (typeof window !== "undefined") {
      window.location.reload();
    }
  };

  const handleCopyDiagnostics = () => {
    if (typeof window === "undefined") return;
    const diagnostics = [
      `=== Prime Section Hub Diagnostic Report ===`,
      `Timestamp: ${new Date().toISOString()}`,
      `URL: ${window.location.href}`,
      `Category: ${is404 ? "404 Not Found" : isTunnelError ? "Dev Server Disconnected" : isDbError ? "Database Standby / Timeout" : isOffline ? "Offline" : "Application Runtime Error"}`,
      `Message: ${rawMessage || "No message provided"}`,
      rawStack ? `\nStack Trace:\n${rawStack}` : ``,
    ].filter(Boolean).join("\n");

    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(diagnostics).then(() => {
        setCopied(true);
        setTimeout(() => setCopied(false), 2500);
      }).catch(() => {
        fallbackCopy(diagnostics);
      });
    } else {
      fallbackCopy(diagnostics);
    }
  };

  const fallbackCopy = (text: string) => {
    try {
      const textarea = document.createElement("textarea");
      textarea.value = text;
      textarea.style.position = "fixed";
      textarea.style.opacity = "0";
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand("copy");
      document.body.removeChild(textarea);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      // Ignore copy error
    }
  };

  // Determine copy text
  const displayBadge = is404
    ? "404 NOT FOUND"
    : isTunnelError
    ? "DEV SERVER DISCONNECTED"
    : isDbError
    ? "DATABASE STANDBY"
    : isOffline
    ? "OFFLINE"
    : "APPLICATION ERROR";

  const displayTitle = title || (
    is404
      ? t("errors.page_not_found_title", "Page Not Found")
      : isTunnelError
      ? t("errors.dev_server_title", "Dev Server Connection Closed")
      : isDbError
      ? "Database Connecting"
      : isOffline
      ? t("errors.offline_title", "Connection Interrupted")
      : t("errors.title", "Something Went Wrong")
  );

  const displayMessage = isTunnelError
    ? t(
        "errors.dev_server_message",
        "The local development tunnel was restarted or stopped. Please make sure 'npm run dev' is running in your terminal, then click Retry & Reload."
      )
    : isDbError
    ? "The database server was warming up from idle standby. Please click Retry & Reload in a few seconds."
    : isOffline
    ? t(
        "errors.offline_message",
        "It looks like your internet connection is down. Please check your network and try again."
      )
    : is404
    ? t("errors.page_not_found_message", "We couldn't find the page or section you were looking for.")
    : rawMessage || t("errors.message", "An unexpected error occurred on the page. We are working to resolve it.");

  return (
    <div className={`ash-err-wrapper ${isInline ? "ash-err-inline" : "ash-err-fullscreen"}`}>
      <div className="ash-err-card">
        {/* Top Status Badge */}
        <div className={`ash-err-badge ${is404 ? "badge-404" : isTunnelError ? "badge-tunnel" : isDbError ? "badge-db" : "badge-err"}`}>
          <span className="ash-err-dot" />
          <span>{displayBadge}</span>
        </div>

        {/* Visual Icon / Illustration */}
        <div className="ash-err-media">
          {is404 ? (
            Lottie ? (
              <Lottie
                animationData={errorLottieJson}
                loop={true}
                autoplay={true}
                style={{ width: "100%", height: "100%" }}
              />
            ) : (
              <div className="ash-err-placeholder" />
            )
          ) : isTunnelError ? (
            <div className="ash-err-icon-circle tunnel-circle">
              <svg viewBox="0 0 48 48" fill="none" className="ash-err-svg" xmlns="http://www.w3.org/2000/svg">
                <rect width="48" height="48" rx="24" fill="#0284c7" fillOpacity="0.15" />
                <path d="M14 26C14 20.4772 18.4772 16 24 16C28.2426 16 31.8319 18.6402 33.2426 22.382" stroke="#38bdf8" strokeWidth="2.5" strokeLinecap="round" />
                <path d="M12 32H36M24 32V38M18 38H30" stroke="#38bdf8" strokeWidth="2.5" strokeLinecap="round" />
                <circle cx="24" cy="24" r="3" fill="#38bdf8" />
                <path d="M34 26L38 30M38 26L34 30" stroke="#ef4444" strokeWidth="2" strokeLinecap="round" />
              </svg>
            </div>
          ) : isDbError ? (
            <div className="ash-err-icon-circle db-circle">
              <svg viewBox="0 0 48 48" fill="none" className="ash-err-svg" xmlns="http://www.w3.org/2000/svg">
                <rect width="48" height="48" rx="24" fill="#10b981" fillOpacity="0.15" />
                <path d="M14 18C14 15.7909 18.4772 14 24 14C29.5228 14 34 15.7909 34 18M14 18V30C14 32.2091 18.4772 34 24 34C29.5228 34 34 32.2091 34 30V18M14 18C14 20.2091 18.4772 22 24 22C29.5228 22 34 20.2091 34 18M14 24C14 26.2091 18.4772 28 24 28C29.5228 28 34 26.2091 34 24" stroke="#34d399" strokeWidth="2.5" strokeLinecap="round" />
              </svg>
            </div>
          ) : isOffline ? (
            <div className="ash-err-icon-circle offline-circle">
              <svg viewBox="0 0 48 48" fill="none" className="ash-err-svg" xmlns="http://www.w3.org/2000/svg">
                <rect width="48" height="48" rx="24" fill="#f59e0b" fillOpacity="0.15" />
                <path d="M12 18C15.5 15 20.5 13.5 25.5 14M32 16.5C34.5 18 36.5 20 38 22" stroke="#fbbf24" strokeWidth="2.5" strokeLinecap="round" />
                <path d="M16 23C18.5 21 21.5 20 24.5 20M30 21.5C31.5 22.5 32.5 23.5 33.5 25" stroke="#fbbf24" strokeWidth="2.5" strokeLinecap="round" />
                <circle cx="24" cy="32" r="3" fill="#fbbf24" />
                <path d="M10 10L38 38" stroke="#ef4444" strokeWidth="2.5" strokeLinecap="round" />
              </svg>
            </div>
          ) : (
            <div className="ash-err-icon-circle err-circle">
              <svg viewBox="0 0 48 48" fill="none" className="ash-err-svg" xmlns="http://www.w3.org/2000/svg">
                <rect width="48" height="48" rx="24" fill="#ef4444" fillOpacity="0.15" />
                <path d="M24 14V26M24 32H24.02" stroke="#f87171" strokeWidth="3" strokeLinecap="round" />
                <path d="M14 38H34C36.2091 38 37.5886 35.6111 36.4841 33.7L26.4841 16.4C25.3796 14.4889 22.6204 14.4889 21.5159 16.4L11.5159 33.7C10.4114 35.6111 11.7909 38 14 38Z" stroke="#f87171" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </div>
          )}
        </div>

        {/* Text Details */}
        <h1 className="ash-err-title">{displayTitle}</h1>
        <p className="ash-err-message">{displayMessage}</p>

        {/* Action Buttons */}
        <div className="ash-err-actions">
          <button type="button" className="ash-btn-primary" onClick={handleReload}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" style={{ marginRight: 6 }}>
              <path d="M21.5 2v6h-6M21.34 15.57a10 10 0 1 1-.57-8.38l5.67-5.67" />
            </svg>
            {t("errors.retry", "Retry & Reload")}
          </button>

          <a href="/app/sections" className="ash-btn-secondary">
            Explore Sections
          </a>
        </div>

        {/* Technical Diagnostics Accordion */}
        {(rawMessage || rawStack) && (
          <div className="ash-err-details-section">
            <button
              type="button"
              className="ash-err-details-toggle"
              onClick={() => setShowDetails((prev) => !prev)}
            >
              <span style={{ display: "inline-block", transform: showDetails ? "rotate(90deg)" : "rotate(0deg)", transition: "transform 0.15s ease", marginRight: 6 }}>
                ▶
              </span>
              {showDetails ? "Hide Technical Details" : "View Error Details & Diagnostics"}
            </button>

            {showDetails && (
              <div className="ash-err-details-box">
                <div className="ash-err-details-header">
                  <span className="ash-err-details-tag">Debug Info</span>
                  <button type="button" className="ash-err-copy-btn" onClick={handleCopyDiagnostics}>
                    {copied ? "✓ Copied to Clipboard" : "Copy Diagnostics"}
                  </button>
                </div>

                {rawMessage && (
                  <div className="ash-err-detail-item">
                    <span className="ash-err-label">Error Message:</span>
                    <code className="ash-err-code-inline">{rawMessage}</code>
                  </div>
                )}

                {typeof window !== "undefined" && (
                  <div className="ash-err-detail-item">
                    <span className="ash-err-label">Path:</span>
                    <span className="ash-err-val">{window.location.pathname}{window.location.search}</span>
                  </div>
                )}

                {rawStack && (
                  <div className="ash-err-stack-box">
                    <span className="ash-err-label">Stack Trace:</span>
                    <pre className="ash-err-stack-pre">{rawStack}</pre>
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      <style dangerouslySetInnerHTML={{ __html: `
        .ash-err-wrapper {
          display: flex;
          align-items: center;
          justify-content: center;
          width: 100%;
          box-sizing: border-box;
          color: #ffffff;
          font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;
        }

        .ash-err-fullscreen {
          min-height: 100vh;
          background: radial-gradient(circle at center, #0f172a 0%, #020617 100%);
          padding: 24px;
        }

        .ash-err-inline {
          min-height: 480px;
          background: transparent;
          padding: 24px 16px;
        }

        .ash-err-card {
          display: flex;
          flex-direction: column;
          align-items: center;
          text-align: center;
          background: #0f172a;
          border: 1px solid rgba(255, 255, 255, 0.08);
          border-radius: 20px;
          padding: 36px 32px;
          max-width: 540px;
          width: 100%;
          box-shadow: 0 20px 50px rgba(0, 0, 0, 0.45);
          animation: ashFadeIn 0.35s cubic-bezier(0.16, 1, 0.3, 1) forwards;
          box-sizing: border-box;
        }

        .ash-err-badge {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          font-size: 11px;
          font-weight: 700;
          letter-spacing: 0.8px;
          padding: 5px 12px;
          border-radius: 9999px;
          margin-bottom: 20px;
          text-transform: uppercase;
        }

        .ash-err-dot {
          width: 7px;
          height: 7px;
          border-radius: 50%;
          animation: ashPulse 1.8s infinite ease-in-out;
        }

        .badge-404 { background: rgba(245, 158, 11, 0.12); color: #fbbf24; border: 1px solid rgba(245, 158, 11, 0.25); }
        .badge-404 .ash-err-dot { background: #fbbf24; }

        .badge-tunnel { background: rgba(56, 189, 248, 0.12); color: #38bdf8; border: 1px solid rgba(56, 189, 248, 0.25); }
        .badge-tunnel .ash-err-dot { background: #38bdf8; }

        .badge-db { background: rgba(52, 211, 153, 0.12); color: #34d399; border: 1px solid rgba(52, 211, 153, 0.25); }
        .badge-db .ash-err-dot { background: #34d399; }

        .badge-err { background: rgba(239, 68, 68, 0.12); color: #f87171; border: 1px solid rgba(239, 68, 68, 0.25); }
        .badge-err .ash-err-dot { background: #f87171; }

        .ash-err-media {
          width: 100%;
          height: 140px;
          margin-bottom: 16px;
          display: flex;
          align-items: center;
          justify-content: center;
        }

        .ash-err-icon-circle {
          width: 88px;
          height: 88px;
          border-radius: 50%;
          display: flex;
          align-items: center;
          justify-content: center;
          border: 1px solid rgba(255, 255, 255, 0.08);
          animation: ashIconFloat 3s ease-in-out infinite alternate;
        }

        .ash-err-svg {
          width: 54px;
          height: 54px;
        }

        .ash-err-title {
          font-size: 22px;
          font-weight: 800;
          color: #f8fafc;
          margin: 0 0 10px 0;
          letter-spacing: -0.4px;
        }

        .ash-err-message {
          font-size: 14px;
          color: #94a3b8;
          line-height: 1.55;
          margin: 0 0 24px 0;
          max-width: 440px;
        }

        .ash-err-actions {
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 12px;
          flex-wrap: wrap;
          width: 100%;
          margin-bottom: 20px;
        }

        .ash-btn-primary {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          background: #10b981;
          border: none;
          color: #ffffff;
          font-weight: 700;
          font-size: 14px;
          padding: 10px 24px;
          border-radius: 8px;
          cursor: pointer;
          transition: all 0.2s ease;
          text-decoration: none;
          box-shadow: 0 4px 12px rgba(16, 185, 129, 0.3);
        }

        .ash-btn-primary:hover {
          background: #059669;
          transform: translateY(-1px);
          box-shadow: 0 6px 16px rgba(16, 185, 129, 0.4);
        }

        .ash-btn-secondary {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          background: rgba(255, 255, 255, 0.06);
          border: 1px solid rgba(255, 255, 255, 0.12);
          color: #cbd5e1;
          font-weight: 600;
          font-size: 14px;
          padding: 10px 20px;
          border-radius: 8px;
          cursor: pointer;
          transition: all 0.2s ease;
          text-decoration: none;
        }

        .ash-btn-secondary:hover {
          background: rgba(255, 255, 255, 0.1);
          color: #ffffff;
        }

        .ash-err-details-section {
          width: 100%;
          margin-top: 10px;
          border-top: 1px solid rgba(255, 255, 255, 0.06);
          padding-top: 16px;
          text-align: left;
        }

        .ash-err-details-toggle {
          background: none;
          border: none;
          color: #64748b;
          font-size: 12px;
          font-weight: 600;
          cursor: pointer;
          padding: 4px 0;
          display: inline-flex;
          align-items: center;
          transition: color 0.15s ease;
        }

        .ash-err-details-toggle:hover {
          color: #94a3b8;
        }

        .ash-err-details-box {
          margin-top: 10px;
          background: #090d16;
          border: 1px solid rgba(255, 255, 255, 0.06);
          border-radius: 10px;
          padding: 14px;
          font-size: 12px;
        }

        .ash-err-details-header {
          display: flex;
          align-items: center;
          justify-content: space-between;
          margin-bottom: 10px;
          padding-bottom: 8px;
          border-bottom: 1px solid rgba(255, 255, 255, 0.05);
        }

        .ash-err-details-tag {
          font-size: 10px;
          font-weight: 700;
          letter-spacing: 0.5px;
          color: #64748b;
          text-transform: uppercase;
        }

        .ash-err-copy-btn {
          background: rgba(255, 255, 255, 0.08);
          border: 1px solid rgba(255, 255, 255, 0.1);
          color: #cbd5e1;
          font-size: 11px;
          font-weight: 600;
          padding: 3px 10px;
          border-radius: 4px;
          cursor: pointer;
          transition: all 0.15s ease;
        }

        .ash-err-copy-btn:hover {
          background: rgba(255, 255, 255, 0.15);
          color: #ffffff;
        }

        .ash-err-detail-item {
          display: flex;
          flex-direction: column;
          gap: 4px;
          margin-bottom: 8px;
        }

        .ash-err-label {
          color: #64748b;
          font-size: 11px;
          font-weight: 600;
        }

        .ash-err-val {
          color: #94a3b8;
          word-break: break-all;
        }

        .ash-err-code-inline {
          background: rgba(239, 68, 68, 0.1);
          color: #f87171;
          padding: 4px 8px;
          border-radius: 4px;
          word-break: break-all;
          font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
          font-size: 11px;
        }

        .ash-err-stack-box {
          margin-top: 8px;
        }

        .ash-err-stack-pre {
          background: #020617;
          border: 1px solid rgba(255, 255, 255, 0.04);
          color: #94a3b8;
          padding: 10px;
          border-radius: 6px;
          overflow-x: auto;
          max-height: 180px;
          font-size: 11px;
          line-height: 1.45;
          font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
          margin-top: 4px;
          white-space: pre-wrap;
          word-break: break-all;
        }

        @keyframes ashFadeIn {
          from { opacity: 0; transform: translateY(12px) scale(0.98); }
          to { opacity: 1; transform: translateY(0) scale(1); }
        }

        @keyframes ashPulse {
          0%, 100% { opacity: 1; transform: scale(1); }
          50% { opacity: 0.4; transform: scale(0.85); }
        }

        @keyframes ashIconFloat {
          from { transform: translateY(0); }
          to { transform: translateY(-4px); }
        }

        @media (max-width: 480px) {
          .ash-err-card { padding: 24px 18px; }
          .ash-err-title { font-size: 19px; }
          .ash-err-message { font-size: 13px; }
          .ash-err-actions { flex-direction: column; width: 100%; }
          .ash-btn-primary, .ash-btn-secondary { width: 100%; }
        }
      `}} />
    </div>
  );
}
