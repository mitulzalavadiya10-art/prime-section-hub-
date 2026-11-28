import type { ActionFunctionArgs, LoaderFunctionArgs } from "react-router";
import { useLoaderData, useSubmit } from "react-router";
import { useEffect, useState } from "react";
import db from "../db.server";
import notificationPng from "../assets/images/notification.png";

export const loader = async ({ request }: LoaderFunctionArgs) => {
  const url = new URL(request.url);
  const shop = url.searchParams.get("shop") || "";
  const appId = process.env.ONESIGNAL_APP_ID || "";
  
  const pushSub = await (db as any).pushSubscription.findFirst({
    where: { shop },
  });
  const isSubscribedInDb = !!pushSub;

  return { shop, appId, isSubscribedInDb };
};

export const action = async ({ request }: ActionFunctionArgs) => {
  const formData = await request.formData();
  const shop = formData.get("shop") as string;
  const playerId = formData.get("playerId") as string;

  if (!shop || !playerId) {
    return { success: false, error: "Missing shop or playerId" };
  }

  try {
    await (db as any).pushSubscription.upsert({
      where: { playerId },
      update: { shop },
      create: { shop, playerId },
    });
    return { success: true };
  } catch (err: any) {
    return { success: false, error: err.message || "Database error" };
  }
};

export default function PushSubscribe() {
  const { shop, appId, isSubscribedInDb } = useLoaderData<typeof loader>();
  const submit = useSubmit();

  const [status, setStatus] = useState<"loading" | "prompting" | "already" | "success" | "error">("loading");
  const [errorMsg, setErrorMsg] = useState("");
  const [testSent, setTestSent] = useState(false);
  const [oneSignalActive, setOneSignalActive] = useState(false);

  const handleRegister = (playerId: string, isNew = true) => {
    try { localStorage.setItem("prime-section-hub_push_subscribed", "true"); } catch {}
    try {
      if (window.opener && !window.opener.closed) {
        window.opener.postMessage({ type: "PRIME_SECTION_HUB_PUSH_SUBSCRIBED" }, "*");
      }
    } catch {}
    if (isNew) {
      submit({ shop, playerId }, { method: "POST" });
    }
    setStatus("success");
  };

  const sendTestNotification = async () => {
    if (typeof Notification !== "undefined") {
      try {
        if (Notification.permission === "granted") {
          new Notification("Prime Section Hub Alert", {
            body: "Notifications are successfully active on your store!",
          });
          setTestSent(true);
          setTimeout(() => setTestSent(false), 3000);
        } else {
          const perm = await Notification.requestPermission();
          if (perm === "granted") {
            new Notification("Prime Section Hub Alert", {
              body: "Notifications are successfully active on your store!",
            });
            setTestSent(true);
            setTimeout(() => setTestSent(false), 3000);
          }
        }
      } catch (_) {}
    }
  };

  useEffect(() => {
    // Check DB status first
    if (isSubscribedInDb) {
      try { localStorage.setItem("prime-section-hub_push_subscribed", "true"); } catch {}
      try {
        if (window.opener && !window.opener.closed) {
          window.opener.postMessage({ type: "PRIME_SECTION_HUB_PUSH_SUBSCRIBED" }, "*");
        }
      } catch {}
      setStatus("already");
      return;
    }

    if (typeof Notification !== "undefined" && Notification.permission === "denied") {
      setStatus("error");
      setErrorMsg("Notifications are blocked in your browser. Go to browser Settings → Site Settings → Notifications and allow this site.");
      return;
    }

    // Load OneSignal if configured
    if (!appId) {
      setStatus("prompting");
      return;
    }

    const existing = document.querySelector('script[src*="OneSignalSDK"]');
    if (existing) {
      setStatus("prompting");
      return;
    }

    const script = document.createElement("script");
    script.src = "https://cdn.onesignal.com/sdks/web/v16/OneSignalSDK.page.js";
    script.defer = true;
    document.head.appendChild(script);

    script.onload = () => {
      (window as any).OneSignalDeferred = (window as any).OneSignalDeferred || [];
      (window as any).OneSignalDeferred.push(async function (OneSignal: any) {
        try {
          if (!(window as any).__oneSignalInitialized) {
            (window as any).__oneSignalInitialized = true;
            await OneSignal.init({
              appId: appId,
              allowLocalhostAsSecureOrigin: true,
            });
          }
          setOneSignalActive(true);

          const existingId = OneSignal.User?.PushSubscription?.id;
          if (existingId) {
            if (!isSubscribedInDb) {
              handleRegister(existingId, true);
            } else {
              setStatus("already");
            }
            return;
          }

          setStatus("prompting");

          OneSignal.User.PushSubscription.addEventListener("change", (event: any) => {
            if (event.current.id) {
              handleRegister(event.current.id, true);
            }
          });
        } catch (_) {
          setStatus("prompting");
        }
      });
    };

    script.onerror = () => { setStatus("prompting"); };
  }, [appId, isSubscribedInDb]);

  const triggerNativeFallback = async () => {
    try {
      const permission = await Notification.requestPermission();
      if (permission === "granted") {
        const playerId = `native_${shop}_${Date.now()}_${Math.random().toString(36).slice(2)}`;
        handleRegister(playerId, true);
        sendTestNotification();
      } else {
        setStatus("error");
        setErrorMsg("You denied notifications. Please allow them from your browser settings and try again.");
      }
    } catch (e: any) {
      setStatus("error");
      setErrorMsg("Could not request permission: " + e.message);
    }
  };

  const handlePrompt = async () => {
    if (oneSignalActive) {
      const OneSignalDeferred = (window as any).OneSignalDeferred;
      OneSignalDeferred.push(async function (OneSignal: any) {
        try {
          await OneSignal.Notifications.requestPermission();
          const id = OneSignal.User?.PushSubscription?.id;
          if (id) {
            handleRegister(id, true);
            sendTestNotification();
          } else {
            triggerNativeFallback();
          }
        } catch (_) {
          triggerNativeFallback();
        }
      });
    } else {
      triggerNativeFallback();
    }
  };

  return (
    <>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Outfit:wght@400;500;600;700;800;900&display=swap');
        
        * {
          box-sizing: border-box;
          margin: 0;
          padding: 0;
          font-family: 'Outfit', -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
          -webkit-font-smoothing: antialiased;
        }

        body {
          background: radial-gradient(circle at 50% 0%, #f8fafc 0%, #eef2f6 100%);
          min-height: 100vh;
        }

        @keyframes cardPopIn {
          0% {
            opacity: 0;
            transform: translateY(18px) scale(0.97);
          }
          100% {
            opacity: 1;
            transform: translateY(0) scale(1);
          }
        }

        @keyframes checkPop {
          0% {
            transform: scale(0);
            opacity: 0;
          }
          65% {
            transform: scale(1.18);
          }
          100% {
            transform: scale(1);
            opacity: 1;
          }
        }

        @keyframes pulseGlow {
          0% {
            box-shadow: 0 10px 24px rgba(16, 185, 129, 0.35), 0 0 0 0 rgba(16, 185, 129, 0.3);
          }
          70% {
            box-shadow: 0 10px 24px rgba(16, 185, 129, 0.35), 0 0 0 10px rgba(16, 185, 129, 0);
          }
          100% {
            box-shadow: 0 10px 24px rgba(16, 185, 129, 0.35), 0 0 0 0 rgba(16, 185, 129, 0);
          }
        }

        @keyframes spin {
          to { transform: rotate(360deg); }
        }

        @keyframes badgeFloat {
          0%, 100% { transform: translateY(0); }
          50% { transform: translateY(-3px); }
        }

        .push-card {
          animation: cardPopIn 0.4s cubic-bezier(0.16, 1, 0.3, 1) forwards;
          transition: transform 0.25s ease, box-shadow 0.25s ease;
        }

        .check-anim {
          animation: checkPop 0.45s cubic-bezier(0.34, 1.56, 0.64, 1) forwards, pulseGlow 2.5s infinite 0.5s;
        }

        .badge-float {
          animation: badgeFloat 4s ease-in-out infinite;
        }

        .btn-primary-action {
          width: 100%;
          padding: 13px 22px;
          border-radius: 14px;
          background: linear-gradient(135deg, #18181b 0%, #09090b 100%);
          color: #ffffff;
          border: 1px solid rgba(255, 255, 255, 0.12);
          font-size: 14px;
          font-weight: 700;
          cursor: pointer;
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 9px;
          letter-spacing: -0.2px;
          box-shadow: 0 8px 22px rgba(0, 0, 0, 0.18), 0 2px 6px rgba(0, 0, 0, 0.08);
          transition: all 0.2s cubic-bezier(0.16, 1, 0.3, 1);
        }

        .btn-primary-action:hover {
          background: #000000;
          transform: translateY(-1.5px);
          box-shadow: 0 12px 28px rgba(0, 0, 0, 0.25), 0 4px 10px rgba(0, 0, 0, 0.12);
        }

        .btn-primary-action:active {
          transform: translateY(0) scale(0.99);
        }

        .btn-secondary-action {
          width: 100%;
          padding: 11px 20px;
          border-radius: 14px;
          background: #f8fafc;
          color: #1e293b;
          border: 1px solid #e2e8f0;
          font-size: 13.5px;
          font-weight: 600;
          cursor: pointer;
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 8px;
          transition: all 0.2s ease;
        }

        .btn-secondary-action:hover {
          background: #f1f5f9;
          border-color: #cbd5e1;
          color: #0f172a;
        }

        .btn-secondary-action:active {
          background: #e2e8f0;
        }

        .feature-item {
          display: flex;
          align-items: flex-start;
          gap: 10px;
          text-align: left;
          padding: 8px 12px;
          border-radius: 10px;
          background: rgba(248, 250, 252, 0.8);
          border: 1px solid #f1f5f9;
        }
      `}</style>

      <div style={{
        minHeight: "100vh",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "24px 20px"
      }}>
        <div className="push-card" style={{
          maxWidth: "420px",
          width: "100%",
          background: "#ffffff",
          borderRadius: "26px",
          padding: "36px 28px 28px",
          textAlign: "center",
          border: "1px solid rgba(226, 232, 240, 0.9)",
          boxShadow: "0 25px 60px -15px rgba(15, 23, 42, 0.08), 0 10px 20px -5px rgba(15, 23, 42, 0.04)"
        }}>

          {/* Top Floating Dark Badge */}
          <div className="badge-float" style={{
            width: "64px",
            height: "64px",
            borderRadius: "20px",
            background: "linear-gradient(135deg, #18181b 0%, #09090b 100%)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            margin: "0 auto 18px",
            boxShadow: "0 10px 25px -4px rgba(0, 0, 0, 0.25), 0 0 0 4px rgba(24, 24, 27, 0.04)",
            border: "1px solid rgba(255, 255, 255, 0.14)"
          }}>
            <img
              src={notificationPng}
              alt="Alerts"
              style={{
                width: "32px",
                height: "32px",
                objectFit: "contain",
                filter: "brightness(0) invert(1)"
              }}
            />
          </div>

          <h1 style={{ fontSize: "22px", fontWeight: "800", color: "#0f172a", marginBottom: "6px", letterSpacing: "-0.5px" }}>
            Prime Section Hub Alerts
          </h1>
          <p style={{ fontSize: "13.5px", color: "#64748b", lineHeight: "1.55", marginBottom: "22px" }}>
            Get instant notifications for new section templates, weekly tips, and live alerts for your Shopify store.
          </p>

          <div style={{
            height: "1px",
            background: "linear-gradient(90deg, transparent, #e2e8f0 20%, #e2e8f0 80%, transparent)",
            marginBottom: "22px"
          }} />

          {/* 1. Loading State */}
          {status === "loading" && (
            <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "12px", padding: "16px 0" }}>
              <div style={{
                width: "28px",
                height: "28px",
                border: "2.5px solid #e2e8f0",
                borderTopColor: "#0f172a",
                borderRadius: "50%",
                animation: "spin 0.75s linear infinite"
              }} />
              <span style={{ fontSize: "13px", color: "#64748b", fontWeight: "500" }}>
                Checking subscription status...
              </span>
            </div>
          )}

          {/* 2. Prompting State (Not Yet Subscribed) */}
          {status === "prompting" && (
            <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
              <div style={{
                display: "flex",
                flexDirection: "column",
                gap: "8px",
                marginBottom: "4px"
              }}>
                <div className="feature-item">
                  <div style={{ fontSize: "15px", lineHeight: "1" }}>⚡</div>
                  <div style={{ fontSize: "12.5px", color: "#334155", fontWeight: "500", lineHeight: "1.4" }}>
                    <strong>Instant Section Drops:</strong> Be the first to try newly published high-converting Liquid sections.
                  </div>
                </div>
                <div className="feature-item">
                  <div style={{ fontSize: "15px", lineHeight: "1" }}>💡</div>
                  <div style={{ fontSize: "12.5px", color: "#334155", fontWeight: "500", lineHeight: "1.4" }}>
                    <strong>Conversion Tips:</strong> Weekly store optimization ideas crafted for Shopify merchants.
                  </div>
                </div>
              </div>

              <button
                type="button"
                className="btn-primary-action"
                onClick={handlePrompt}
              >
                <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="#ffffff" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
                  <path d="M13.73 21a2 2 0 0 1-3.46 0" />
                </svg>
                Allow Notifications
              </button>

              <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: "5px", marginTop: "2px" }}>
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#94a3b8" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
                  <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                </svg>
                <p style={{ fontSize: "11.5px", color: "#94a3b8" }}>
                  You can mute or change alerts anytime in your browser settings
                </p>
              </div>
            </div>
          )}

          {/* 3. Already Subscribed */}
          {status === "already" && (
            <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "10px" }}>
              <div className="check-anim" style={{
                width: "58px",
                height: "58px",
                borderRadius: "50%",
                background: "linear-gradient(135deg, #10b981 0%, #059669 100%)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                marginBottom: "4px"
              }}>
                <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#ffffff" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                  <polyline points="20 6 9 17 4 12" />
                </svg>
              </div>

              <div style={{ fontSize: "18px", fontWeight: "800", color: "#0f172a", letterSpacing: "-0.3px" }}>
                Notifications Active!
              </div>
              <div style={{ fontSize: "13px", color: "#64748b", lineHeight: "1.5" }}>
                Your browser is successfully configured to receive instant alerts and updates.
              </div>

              <div style={{ width: "100%", display: "flex", flexDirection: "column", gap: "9px", marginTop: "14px" }}>
                <button
                  type="button"
                  className="btn-primary-action"
                  onClick={sendTestNotification}
                >
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#ffffff" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
                    <path d="M13.73 21a2 2 0 0 1-3.46 0" />
                  </svg>
                  {testSent ? "✓ Test Alert Sent!" : "Send Test Alert"}
                </button>

                <button
                  type="button"
                  className="btn-secondary-action"
                  onClick={() => { try { window.close(); } catch {} }}
                >
                  Close Window
                </button>
              </div>
            </div>
          )}

          {/* 4. Just Subscribed (Success) */}
          {status === "success" && (
            <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "10px" }}>
              <div className="check-anim" style={{
                width: "58px",
                height: "58px",
                borderRadius: "50%",
                background: "linear-gradient(135deg, #10b981 0%, #059669 100%)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                marginBottom: "4px"
              }}>
                <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#ffffff" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                  <polyline points="20 6 9 17 4 12" />
                </svg>
              </div>

              <div style={{ fontSize: "18px", fontWeight: "800", color: "#0f172a", letterSpacing: "-0.3px" }}>
                You're all set!
              </div>
              <div style={{ fontSize: "13px", color: "#64748b", lineHeight: "1.5" }}>
                Notifications are now enabled for this store.
              </div>

              <div style={{ width: "100%", display: "flex", flexDirection: "column", gap: "9px", marginTop: "14px" }}>
                <button
                  type="button"
                  className="btn-primary-action"
                  onClick={sendTestNotification}
                >
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#ffffff" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
                    <path d="M13.73 21a2 2 0 0 1-3.46 0" />
                  </svg>
                  {testSent ? "✓ Test Alert Sent!" : "Send Test Alert"}
                </button>

                <button
                  type="button"
                  className="btn-secondary-action"
                  onClick={() => { try { window.close(); } catch {} }}
                >
                  Close Window
                </button>
              </div>
            </div>
          )}

          {/* 5. Error State */}
          {status === "error" && (
            <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "10px" }}>
              <div style={{
                width: "56px",
                height: "56px",
                borderRadius: "50%",
                background: "#fee2e2",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                marginBottom: "4px",
                boxShadow: "0 8px 20px rgba(239, 68, 68, 0.18)"
              }}>
                <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#ef4444" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="12" cy="12" r="10" />
                  <line x1="12" y1="8" x2="12" y2="12" />
                  <line x1="12" y1="16" x2="12.01" y2="16" />
                </svg>
              </div>

              <div style={{ fontSize: "17px", fontWeight: "700", color: "#b91c1c" }}>
                Notifications Blocked
              </div>
              <div style={{ fontSize: "12.5px", color: "#64748b", lineHeight: "1.6" }}>
                {errorMsg}
              </div>

              <button
                type="button"
                className="btn-primary-action"
                onClick={() => setStatus("prompting")}
                style={{ marginTop: "8px" }}
              >
                Try Again
              </button>
            </div>
          )}

          <div style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            gap: "6px",
            marginTop: "24px"
          }}>
            <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="#cbd5e1" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
            </svg>
            <p style={{ fontSize: "11.5px", color: "#94a3b8", fontWeight: "500" }}>
              Powered by Prime Section Hub
            </p>
          </div>
        </div>
      </div>
    </>
  );
}
