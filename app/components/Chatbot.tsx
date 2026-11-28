import React, { useState, useEffect, useRef, lazy, Suspense } from "react";
import { useNavigate } from "react-router";
import kbData from "../data/chatbotKB.json";
import conversationsData from "../data/chatbotConversations.json";
import chatboatLottie from "../assets/lottie/chatboat.json";
import { callAI, type ChatMessage } from "../utils/aiApi";
import paperPlaneIcon from "../assets/images/paper-plane.svg";
import homeIcon from "../assets/images/home.svg";
import commentIcon from "../assets/images/comment-alt.svg";
import { useTranslation } from "react-i18next";

const Lottie = lazy(() =>
  import("lottie-react").then((module: any) => ({
    default: module.default?.default || module.default,
  }))
) as any;

// Web Audio API helper to play a gentle, premium notification sound
const playNotificationSound = () => {
  try {
    const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioContextClass) return;
    const ctx = new AudioContextClass();
    
    const osc1 = ctx.createOscillator();
    const gain1 = ctx.createGain();
    osc1.type = "sine";
    osc1.frequency.setValueAtTime(587.33, ctx.currentTime); // D5
    gain1.gain.setValueAtTime(0, ctx.currentTime);
    gain1.gain.linearRampToValueAtTime(0.04, ctx.currentTime + 0.04);
    gain1.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.3);
    osc1.connect(gain1);
    gain1.connect(ctx.destination);
    
    const osc2 = ctx.createOscillator();
    const gain2 = ctx.createGain();
    osc2.type = "sine";
    osc2.frequency.setValueAtTime(880, ctx.currentTime + 0.06); // A5
    gain2.gain.setValueAtTime(0, ctx.currentTime + 0.06);
    gain2.gain.linearRampToValueAtTime(0.06, ctx.currentTime + 0.1);
    gain2.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.4);
    osc2.connect(gain2);
    gain2.connect(ctx.destination);

    osc1.start(ctx.currentTime);
    osc1.stop(ctx.currentTime + 0.35);
    osc2.start(ctx.currentTime + 0.06);
    osc2.stop(ctx.currentTime + 0.5);
  } catch (error) {
  }
};

interface Message {
  id: string;
  sender: "bot" | "user";
  text: React.ReactNode;
  timestamp: Date;
  hasFeedback?: boolean;
  feedbackGiven?: "positive" | "negative" | null;
  cardType?: "pricing" | "install_steps" | "rewards" | "quantity_calculator" | "none";
}

interface Chip {
  label: string;
  action: () => void;
}

export default function Chatbot() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [mounted, setMounted] = useState(false);
  const [isOpen, setIsOpen] = useState(false);
  const [showTeaser, setShowTeaser] = useState(true);
  const [teaserIndex, setTeaserIndex] = useState(0);

  const teaserTexts = [
    t("chatbot.teaser_1"),
    t("chatbot.teaser_2"),
    t("chatbot.teaser_3")
  ];

  useEffect(() => {
    if (!showTeaser || isOpen) return;
    const interval = setInterval(() => {
      setTeaserIndex(prev => (prev + 1) % teaserTexts.length);
    }, 10000);
    return () => clearInterval(interval);
  }, [showTeaser, isOpen, teaserTexts.length]);

  const [messages, setMessages] = useState<Message[]>([]);
  const [isTyping, setIsTyping] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [inputValue, setInputValue] = useState("");
  const [activeTab, setActiveTab] = useState<"home" | "chat">("home");
  const [chatState, setChatState] = useState<string>("ROOT");
  
  // Advanced UX additions
  const [isSoundEnabled, setIsSoundEnabled] = useState(true);
  const [searchSuggestions, setSearchSuggestions] = useState<string[]>([]);

  const chatContentAreaRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setMounted(true);
  }, []);

  // Initialize conversations
  useEffect(() => {
    if (mounted && messages.length === 0) {
      setMessages([
        {
          id: "welcome-1",
          sender: "bot",
          text: t("chatbot.welcome_msg"),
          timestamp: new Date(),
          cardType: "none",
          hasFeedback: false
        }
      ]);
    }
  }, [mounted, messages.length, t]);

  // Scroll to bottom
  useEffect(() => {
    if (mounted && chatContentAreaRef.current) {
      chatContentAreaRef.current.scrollTo({
        top: chatContentAreaRef.current.scrollHeight,
        behavior: "smooth"
      });
    }
  }, [messages, isTyping, mounted]);

  // Real-time auto-suggestions as user types
  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value;
    setInputValue(value);

    if (!value.trim()) {
      setSearchSuggestions([]);
      return;
    }

    const filtered = kbData
      .filter(item => 
        item.question.toLowerCase().includes(value.toLowerCase()) ||
        item.keywords.some(k => k.toLowerCase().includes(value.toLowerCase()))
      )
      .map(item => item.question)
      .slice(0, 3);

    setSearchSuggestions(filtered);
  };

  // Search logic to query chatbotKB JSON
  const findBestAnswer = (query: string) => {
    const cleaned = query.toLowerCase().trim();
    if (!cleaned) return null;

    const words = cleaned.split(/\s+/).filter(w => w.length >= 2);
    let bestMatch = null;
    let highestScore = 0;
    const possibleSuggestions: { question: string; score: number }[] = [];

    for (const item of kbData) {
      let score = 0;

      // Exact keyword matches using word boundaries to prevent substring mismatch
      for (const keyword of item.keywords) {
        const regex = new RegExp(`\\b${keyword.replace(/[-\/\\^$*+?.()|[\]{}]/g, '\\$&')}\\b`, 'i');
        if (regex.test(cleaned)) {
          score += 4;
        }
      }

      // Word matches inside question/answer
      for (const word of words) {
        if (item.question.toLowerCase().includes(word)) {
          score += 2;
        }
        if (item.answer.toLowerCase().includes(word)) {
          score += 1;
        }
      }

      if (score > 0) {
        possibleSuggestions.push({ question: item.question, score });
      }

      if (score > highestScore) {
        highestScore = score;
        bestMatch = item;
      }
    }

    const sortedSuggestions = possibleSuggestions
      .sort((a, b) => b.score - a.score)
      .map(item => item.question)
      .slice(0, 3);

    return {
      match: highestScore >= 2 ? bestMatch : null,
      suggestions: sortedSuggestions
    };
  };

  const addBotResponse = (
    userText: string, 
    botText: React.ReactNode, 
    nextState: string, 
    cardType: Message["cardType"] = "none",
    delay = 1000
  ) => {
    setMessages(prev => [...prev, {
      id: Math.random().toString(),
      sender: "user",
      text: userText,
      timestamp: new Date()
    }]);

    setIsTyping(true);

    setTimeout(() => {
      setIsTyping(false);
      setMessages(prev => [...prev, {
        id: Math.random().toString(),
        sender: "bot",
        text: botText,
        timestamp: new Date(),
        cardType,
        hasFeedback: true,
        feedbackGiven: null
      }]);
      setChatState(nextState);
      if (isSoundEnabled) playNotificationSound();
    }, delay);
  };

  // Feedback feedback handler
  const handleFeedback = (msgId: string, rating: "positive" | "negative") => {
    setMessages(prev => prev.map(msg => {
      if (msg.id === msgId) {
        return {
          ...msg,
          feedbackGiven: rating,
          text: (
            <div>
              {msg.text}
              <div style={{
                marginTop: "12px",
                paddingTop: "8px",
                borderTop: "1.5px solid #000000",
                fontSize: "11px",
                color: "#71717a",
                fontWeight: 600,
                display: "flex",
                alignItems: "center",
                gap: "5px"
              }}>
                {rating === "positive" ? " Thank you for your feedback!" : " Noted. Connecting you to help resources."}
              </div>
            </div>
          )
        };
      }
      return msg;
    }));
  };

  // 1. Interactive Pricing Card Component (New Brutalist Editorial Black and White)
  // 1. Interactive Pricing Card
  const renderPricingCard = () => (
    <div style={{
      backgroundColor: "#ffffff",
      borderRadius: "0px",
      border: "2px solid #000000",
      padding: "16px",
      marginTop: "10px",
      boxShadow: "4px 4px 0px #000000"
    }}>
      <div style={{ fontWeight: 900, fontSize: "14px", color: "#000000", marginBottom: "12px", textTransform: "uppercase", letterSpacing: "0.5px" }}> {t("chatbot.pricing_title")}</div>
      
      <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
        {[
          { plan: t("chatbot.starter_plan"), cost: "$5/mo", desc: t("chatbot.starter_desc") },
          { plan: t("chatbot.reels_title"), cost: "$1", desc: t("chatbot.one_time") },
          { plan: t("chatbot.shape_title"), cost: "$2", desc: t("chatbot.one_time") },
          { plan: t("chatbot.ig_feed_title"), cost: "$5", desc: t("chatbot.one_time") },
          { plan: t("chatbot.arch_slider_title"), cost: "$10", desc: t("chatbot.one_time") }
        ].map((p, idx) => (
          <div key={idx} style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            padding: "10px 12px",
            backgroundColor: "#ffffff",
            borderRadius: "0px",
            border: "1.5px solid #000000"
          }}>
            <div>
              <div style={{ fontSize: "12px", fontWeight: 900, color: "#000000" }}>{p.plan}</div>
              <div style={{ fontSize: "10px", color: "#71717a", marginTop: "2px" }}>{p.desc}</div>
            </div>
            <div style={{ fontSize: "12px", fontWeight: 900, color: "#000000" }}>{p.cost}</div>
          </div>
        ))}
      </div>

      <button
        onClick={() => { setIsOpen(false); navigate("/app/billing"); }}
        style={{
          width: "100%",
          backgroundColor: "#000000",
          color: "#ffffff",
          border: "2px solid #000000",
          borderRadius: "0px",
          padding: "12px",
          marginTop: "12px",
          fontSize: "12px",
          fontWeight: 900,
          cursor: "pointer",
          transition: "all 0.15s",
          textTransform: "uppercase",
          letterSpacing: "0.5px"
        }}
        onMouseEnter={(e) => {
          e.currentTarget.style.backgroundColor = "#ffffff";
          e.currentTarget.style.color = "#000000";
        }}
        onMouseLeave={(e) => {
          e.currentTarget.style.backgroundColor = "#000000";
          e.currentTarget.style.color = "#ffffff";
        }}
      >
        {t("chatbot.view_pricing_btn")}
      </button>
    </div>
  );

  // 2. Interactive Setup/Install Visual Guide Card (New Brutalist Editorial Black and White)
  const renderInstallCard = () => (
    <div style={{
      backgroundColor: "#ffffff",
      borderRadius: "0px",
      border: "2px solid #000000",
      padding: "16px",
      marginTop: "10px",
      boxShadow: "4px 4px 0px #000000"
    }}>
      <div style={{ fontWeight: 900, fontSize: "14px", color: "#000000", marginBottom: "12px", textTransform: "uppercase", letterSpacing: "0.5px" }}> {t("chatbot.install_guide_title")}</div>
      
      <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
        {[
          { step: "1", title: t("chatbot.install_step1_title"), desc: t("chatbot.install_step1_desc") },
          { step: "2", title: t("chatbot.install_step2_title"), desc: t("chatbot.install_step2_desc") },
          { step: "3", title: t("chatbot.install_step3_title"), desc: t("chatbot.install_step3_desc") }
        ].map((s, idx) => (
          <div key={idx} style={{ display: "flex", gap: "12px", alignItems: "flex-start" }}>
            <div style={{
              width: "22px",
              height: "22px",
              backgroundColor: "#000000",
              color: "#ffffff",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: "11px",
              fontWeight: 900,
              flexShrink: 0
            }}>{s.step}</div>
            <div>
              <div style={{ fontSize: "12px", fontWeight: 900, color: "#000000" }}>{s.title}</div>
              <div style={{ fontSize: "10.5px", color: "#71717a", lineHeight: "1.4", marginTop: "2px" }}>{s.desc}</div>
            </div>
          </div>
        ))}
      </div>

      <button
        onClick={() => { setIsOpen(false); navigate("/app/sections"); }}
        style={{
          width: "100%",
          backgroundColor: "#000000",
          color: "#ffffff",
          border: "2px solid #000000",
          borderRadius: "0px",
          padding: "12px",
          marginTop: "12px",
          fontSize: "12px",
          fontWeight: 900,
          cursor: "pointer",
          transition: "all 0.15s",
          textTransform: "uppercase",
          letterSpacing: "0.5px"
        }}
        onMouseEnter={(e) => {
          e.currentTarget.style.backgroundColor = "#ffffff";
          e.currentTarget.style.color = "#000000";
        }}
        onMouseLeave={(e) => {
          e.currentTarget.style.backgroundColor = "#000000";
          e.currentTarget.style.color = "#ffffff";
        }}
      >
        {t("chatbot.go_to_explore")}
      </button>
    </div>
  );



  const formatResponseText = (text: string, keywordMatch: string) => {
    let cardType: Message["cardType"] = "none";
    if (keywordMatch.includes("price") || keywordMatch.includes("billing")) {
      cardType = "pricing";
    } else if (keywordMatch.includes("install") || keywordMatch.includes("theme")) {
      cardType = "install_steps";
    }

    let parsedText: React.ReactNode = <div>{text}</div>;

    if (text.includes("Explore Sections")) {
      parsedText = (
        <div>
          Browse standard and premium template components inside our catalog dashboard:
          <br /><br />
          Click to redirect: <span onClick={() => { setIsOpen(false); navigate("/app/sections"); }} style={{ color: "#000000", fontWeight: 900, textDecoration: "underline", cursor: "pointer" }}>{t("chatbot.explore_sections")}</span>
        </div>
      )    } else if (text.includes("Saved Sections") || text.includes("Bundle & Save")) {
      parsedText = (
        <div>
          Access and manage your bookmarked section templates:
          <br /><br />
          Click to redirect: <span onClick={() => { setIsOpen(false); navigate("/app/help"); }} style={{ color: "#000000", fontWeight: 900, textDecoration: "underline", cursor: "pointer" }}>{t("chatbot.saved_sections_link", "Saved Sections")}</span>
        </div>
      );
    } else if (text.includes("Loyalty")) {
      parsedText = (
        <div>
          Manage rewards points multipliers and setup customer share bonuses:
          <br /><br />
          Click to redirect: <span onClick={() => { setIsOpen(false); navigate("/app/grow"); }} style={{ color: "#000000", fontWeight: 900, textDecoration: "underline", cursor: "pointer" }}>{t("chatbot.rewards_dashboard_link", "Rewards dashboard")}</span>
        </div>
      );
    } else if (text.includes("support")) {
      parsedText = (
        <div>
          Need personalized help? Submit a ticket directly on the support channel:
          <br /><br />
          Click to redirect: <span onClick={() => { setIsOpen(false); navigate("/app/help"); }} style={{ color: "#000000", fontWeight: 900, textDecoration: "underline", cursor: "pointer" }}>{t("chatbot.help_portal_link", "Help & Resource portal")}</span>
        </div>
      );
    }

    return { parsedText, cardType };
  };

  const selectKbQuestion = (questionText: string) => {
    const item = kbData.find(q => q.question === questionText);
    if (!item) return;

    const { parsedText, cardType } = formatResponseText(item.answer, item.keywords.join(","));
    addBotResponse(item.question, parsedText, "SUPPORT", cardType, 900);
    setSearchSuggestions([]);
  };

  const handleCustomSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const query = inputValue.trim();
    if (!query) return;

    setInputValue("");
    setIsLoading(true);

    try {
      // Build dynamic system prompt containing the entire knowledge base & condensed example topics
      const kbReference = kbData.map(item => `Q: ${item.question}\nA: ${item.answer}`).join("\n\n");
      const dialogReference = conversationsData.conversations.map((c: any) => {
        return `- Topic: ${c.problem} (${c.domain})`;
      }).join("\n");

      const systemContent = `You are the official AI Support Assistant for "Prime Section Hub", a premium Shopify app that helps merchants install conversion-boosting theme sections and homepage templates.

STRICT INSTRUCTIONS:
- You must ONLY answer questions directly related to Prime Section Hub (sections, homepage templates, installation, pricing, theme customization, etc.).
- If the user asks about unrelated topics (e.g., weather, general knowledge, cooking, math, programming, news, other apps, etc.), you MUST decline politely and say:
  "I'm sorry, but I can only assist with questions related to Prime Section Hub. Is there anything about Prime Section Hub features or theme customization I can help you with today?"
- Always respond in friendly, clear, and concise English. Refer to the knowledge base and the example support topics below to solve the merchant's problem exactly, showing detailed step-by-step guidance.

---
PRIME_SECTION_HUB KNOWLEDGE BASE REFERENCE:
${kbReference}

---
SUPPORTED CONVERSATION TOPICS:
${dialogReference}
---`;

      // Extract conversation history to maintain context
      const historyPayload = messages.slice(-6).map(msg => ({
        role: msg.sender === "user" ? "user" as const : "assistant" as const,
        content: typeof msg.text === "string" ? msg.text : "Interactive cards and instructions shown."
      }));

      // Call external LLM API
      const aiReply = await callAI([
        { role: "system", content: systemContent },
        ...historyPayload,
        { role: "user", content: query }
      ]);

      // Use existing formatting helpers to convert response
      const { parsedText, cardType } = formatResponseText(aiReply, query);
      addBotResponse(query, parsedText, "SUPPORT", cardType, 950);
      setSearchSuggestions([]);
    } catch (err) {
      console.error(err);
      const errorText = <div>{t("errors.something_went_wrong")}</div>;
      addBotResponse(query, errorText, "SUPPORT", "none", 1000);
    } finally {
      setIsLoading(false);
    }
  };

  const goToRoot = (userTriggerText: string) => {
    const text = (
      <div>
        {t("chatbot.how_else_help")}
      </div>
    );
    addBotResponse(userTriggerText, text, "ROOT", "none", 800);
  };

  // State menu triggers
  const handleSectionsOption = (userTriggerText: string) => {
    const text = (
      <div>
        <strong>{t("chatbot.explore_sections")}</strong>:
        <br />
        {t("chatbot.explore_sections_desc")}
        <br /><br />
        <strong>{t("chatbot.main_capabilities")}</strong>
        <ul style={{ paddingLeft: "16px", margin: "6px 0" }}>
          <li>{t("chatbot.cap_1")}</li>
          <li>{t("chatbot.cap_2")}</li>
          <li>{t("chatbot.cap_3")}</li>
        </ul>
        {t("chatbot.what_more")}
      </div>
    );
    addBotResponse(userTriggerText, text, "SECTIONS", "none", 1000);
  };

  const handleGrowRewardsOption = (userTriggerText: string) => {
    const text = (
      <div>
        <strong>{t("chatbot.grow_rewards")}</strong>:
        <br />
        {t("chatbot.grow_rewards_desc")}
        <br /><br />
        <strong>{t("chatbot.features_label")}</strong>
        <ul style={{ paddingLeft: "16px", margin: "6px 0" }}>
          <li>{t("chatbot.feat_1")}</li>
          <li>{t("chatbot.feat_2")}</li>
          <li>{t("chatbot.feat_3")}</li>
        </ul>
      </div>
    );
    addBotResponse(userTriggerText, text, "GROW", "none", 1000);
  };


  const handlePricingOption = (userTriggerText: string) => {
    const text = (
      <div>
        <strong>{t("chatbot.pricing_billing_title")}</strong>:
        <br />
        {t("chatbot.pricing_free_desc")}
        <br /><br />
        {t("chatbot.pricing_paid_desc")}
      </div>
    );
    addBotResponse(userTriggerText, text, "PRICING", "pricing", 1000);
  };

  const handleSupportOption = (userTriggerText: string) => {
    const text = (
      <div>
        <strong>{t("chatbot.troubleshoot_title")}</strong>:
        <br />
        {t("chatbot.troubleshoot_desc")}
        <br /><br />
        {t("chatbot.troubleshoot_sub")}
      </div>
    );
    addBotResponse(userTriggerText, text, "SUPPORT", "none", 1000);
  };

  const renderSuggestionChips = (): Chip[] => {
    switch (chatState) {
      case "ROOT":
        return [
          { label: ` ${t("chatbot.chip_sections")}`, action: () => handleSectionsOption(` ${t("chatbot.chip_sections")}`) },
          { label: ` ${t("chatbot.chip_grow")}`, action: () => handleGrowRewardsOption(` ${t("chatbot.chip_grow")}`) },
          { label: ` ${t("chatbot.chip_pricing")}`, action: () => handlePricingOption(` ${t("chatbot.chip_pricing")}`) },
          { label: ` ${t("chatbot.chip_support")}`, action: () => handleSupportOption(` ${t("chatbot.chip_support")}`) },
          { label: ` ${t("chatbot.chip_real_person")}`, action: () => {
            if ((window as any).Tawk_API && (window as any).Tawk_API.maximize) {
              (window as any).Tawk_API.maximize();
            }
          }},
        ];
      case "SECTIONS":
        return [
          { label: ` ${t("chatbot.chip_how_install")}`, action: handleHowToInstall },
          { label: ` ${t("chatbot.chip_slow_speed")}`, action: handleSpeedOptimize },
          { label: ` ${t("chatbot.chip_back_menu")}`, action: () => goToRoot(` ${t("chatbot.chip_back_menu")}`) },
        ];
      case "GROW":
        return [
          { label: ` ${t("chatbot.chip_setup_loyalty")}`, action: handleSetupLoyalty },
          { label: ` ${t("chatbot.chip_back_menu")}`, action: () => goToRoot(` ${t("chatbot.chip_back_menu")}`) },
        ];
      case "SUPPORT":
      case "PRICING":
      default:
        return [
          { label: ` ${t("chatbot.chip_back_menu")}`, action: () => goToRoot(` ${t("chatbot.chip_back_menu")}`) },
        ];
    }
  };

  const handleHowToInstall = () => selectKbQuestion("How do I install and activate a section in my Shopify theme?");
  const handleSpeedOptimize = () => selectKbQuestion("Will Prime Section Hub sections slow down my store's loading speed?");
  const handleSetupLoyalty = () => selectKbQuestion("How do I set up the 'Grow & Loyalty Rewards' widget for customers?");

  const selectOptionFromHome = (label: string, action: () => void) => {
    setActiveTab("chat");
    action();
  };

  return (
    <div id="chatbot-root" style={{
      position: "fixed",
      bottom: "24px",
      right: "24px",
      zIndex: 99999,
    }}>


      {/* Main Chatbot Window (Editorial Brutalist Black and White) */}
      {isOpen && (
        <div style={{
          width: "390px",
          height: "650px",
          backgroundColor: "#ffffff",
          borderRadius: "0px",
          boxShadow: "10px 10px 0px #000000",
          display: "flex",
          flexDirection: "column",
          overflow: "hidden",
          border: "3px solid #000000",
          animation: "windowScaleIn 0.3s cubic-bezier(0.16, 1, 0.3, 1) forwards",
        }}>
          {/* Header */}
          <div style={{
            background: "#000000",
            padding: "20px",
            color: "#ffffff",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            borderBottom: "3px solid #000000"
          }}>
            <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
              <div style={{
                width: "42px",
                height: "42px",
                borderRadius: "0px",
                backgroundColor: "#ffffff",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: "20px",
                border: "2px solid #ffffff",
              }}>
                
              </div>
              <div>
                <div style={{ fontWeight: 900, fontSize: "15px", letterSpacing: "0.5px", color: "#ffffff", textTransform: "uppercase" }}>{t("chatbot.app_name")}</div>
                <div style={{ display: "flex", alignItems: "center", gap: "6px", fontSize: "10.5px", opacity: 0.9, marginTop: "3px" }}>
                  <span style={{
                    width: "7px",
                    height: "7px",
                    borderRadius: "50%",
                    backgroundColor: "#ffffff",
                    display: "inline-block",
                    boxShadow: "0 0 6px #ffffff",
                    animation: isLoading ? "pulseWhite 1s infinite alternate" : "none"
                  }}></span>
                  {isLoading ? t("chatbot.thinking") : t("chatbot.online")}
                </div>
              </div>
            </div>
            
            <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
              {/* Sound Toggle */}
              <button 
                onClick={() => setIsSoundEnabled(!isSoundEnabled)}
                title={isSoundEnabled ? t("chatbot.disable_sounds") : t("chatbot.enable_sounds")}
                style={{
                  background: "transparent",
                  border: "none",
                  fontSize: "14px",
                  cursor: "pointer",
                  color: "#ffffff",
                  opacity: isSoundEnabled ? 1 : 0.4,
                  transition: "opacity 0.2s",
                  padding: "4px"
                }}
              >
                {isSoundEnabled ? "" : ""}
              </button>

              {/* Minimize/Close Button - Sleek Brutalist Outline */}
              <button 
                onClick={() => setIsOpen(false)}
                title={t("common.close")}
                style={{
                  background: "#ffffff",
                  border: "2px solid #ffffff",
                  borderRadius: "0px",
                  padding: "6px 12px",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  color: "#000000",
                  cursor: "pointer",
                  fontSize: "11px",
                  fontWeight: 900,
                  transition: "all 0.15s",
                  textTransform: "uppercase",
                  letterSpacing: "0.5px"
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.background = "#000000";
                  e.currentTarget.style.color = "#ffffff";
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.background = "#ffffff";
                  e.currentTarget.style.color = "#000000";
                }}
              >
                 {t("common.close")}
              </button>
            </div>
          </div>

          {/* Navigation Tabs */}
          <div style={{
            display: "flex",
            borderBottom: "2px solid #000000",
            backgroundColor: "#f4f4f5",
            padding: "0",
          }}>
            <button 
              onClick={() => setActiveTab("home")}
              style={{
                flex: 1,
                padding: "14px 10px",
                border: "none",
                background: activeTab === "home" ? "#ffffff" : "transparent",
                fontWeight: 900,
                color: "#000000",
                cursor: "pointer",
                fontSize: "12px",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                gap: "8px",
                transition: "all 0.15s",
                textTransform: "uppercase",
                letterSpacing: "0.5px",
                borderRight: "2px solid #000000"
              }}
            >
              <img src={homeIcon} alt="Home" style={{ width: "14px", height: "14px", filter: "invert(0)" }} />
              {t("chatbot.tab_home")}
            </button>
            <button 
              onClick={() => setActiveTab("chat")}
              style={{
                flex: 1,
                padding: "14px 10px",
                border: "none",
                background: activeTab === "chat" ? "#ffffff" : "transparent",
                fontWeight: 900,
                color: "#000000",
                cursor: "pointer",
                fontSize: "12px",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                gap: "8px",
                transition: "all 0.15s",
                textTransform: "uppercase",
                letterSpacing: "0.5px"
              }}
            >
              <img src={commentIcon} alt="Chat" style={{ width: "14px", height: "14px", filter: "invert(0)" }} />
              {t("chatbot.tab_assistant")}
            </button>
          </div>

          {/* Content Area */}
          <div className="chat-content-area" style={{
            flex: 1,
            overflowY: activeTab === "home" ? "auto" : "hidden",
            padding: "18px",
            backgroundColor: "#ffffff",
            display: "flex",
            flexDirection: "column",
          }}>
            {activeTab === "home" ? (
              <div style={{ display: "flex", flexDirection: "column", gap: "18px" }}>
                {/* Hero Feature Card */}
                <div style={{
                  background: "#ffffff",
                  borderRadius: "0px",
                  padding: "16px",
                  border: "2px solid #000000",
                  boxShadow: "4px 4px 0px #000000"
                }}>
                  <div style={{ fontWeight: 900, color: "#000000", fontSize: "14px", textTransform: "uppercase", letterSpacing: "0.5px" }}>
                    {t("chatbot.home_hero_title")}
                  </div>
                  <div style={{ fontSize: "11.5px", color: "#27272a", marginTop: "8px", lineHeight: "1.6" }}>
                    {t("chatbot.home_hero_desc")}
                  </div>
                </div>

                {/* Grid Menu */}
                <div>
                  <div style={{ fontWeight: 900, fontSize: "11px", color: "#000000", textTransform: "uppercase", letterSpacing: "1px", marginBottom: "8px" }}>
                    {t("chatbot.home_modules_title")}
                  </div>
                  
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px" }}>
                    {[
                      { lbl: ` ${t("chatbot.explore_sections")}`, act: () => handleSectionsOption(t("chatbot.explore_sections")) },
                      { lbl: ` ${t("chatbot.grow_rewards")}`, act: () => handleGrowRewardsOption(t("chatbot.grow_rewards")) },
                    ].map((btn, i) => (
                      <button
                        key={i}
                        onClick={() => selectOptionFromHome(btn.lbl, btn.act)}
                        style={{
                          backgroundColor: "#ffffff",
                          border: "2px solid #000000",
                          borderRadius: "0px",
                          padding: "12px 14px",
                          fontSize: "12px",
                          textAlign: "left",
                          color: "#000000",
                          cursor: "pointer",
                          fontWeight: 900,
                          transition: "all 0.15s",
                          textTransform: "uppercase",
                          letterSpacing: "0.5px"
                        }}
                        onMouseEnter={(e) => {
                          e.currentTarget.style.backgroundColor = "#000000";
                          e.currentTarget.style.color = "#ffffff";
                          e.currentTarget.style.transform = "translate(-2px, -2px)";
                          e.currentTarget.style.boxShadow = "2px 2px 0px #000000";
                        }}
                        onMouseLeave={(e) => {
                          e.currentTarget.style.backgroundColor = "#ffffff";
                          e.currentTarget.style.color = "#000000";
                          e.currentTarget.style.transform = "none";
                          e.currentTarget.style.boxShadow = "none";
                        }}
                      >
                        {btn.lbl}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Helpful Links */}
                <div>
                  <div style={{ fontWeight: 900, fontSize: "11px", color: "#000000", textTransform: "uppercase", letterSpacing: "1px", marginBottom: "8px" }}>
                    {t("chatbot.home_help_title")}
                  </div>
                  <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                    {[
                      { txt: ` ${t("chatbot.home_pricing_link")}`, path: "/app/billing" },
                      { txt: ` ${t("chatbot.home_guides_link")}`, path: "/app/help" },
                    ].map((lk, idx) => (
                      <div 
                        key={idx}
                        onClick={() => { setIsOpen(false); navigate(lk.path); }} 
                        style={{ 
                          cursor: "pointer", 
                          backgroundColor: "#ffffff", 
                          border: "2px dashed #000000", 
                          borderRadius: "0px", 
                          padding: "12px 14px", 
                          fontSize: "12.5px", 
                          color: "#000000", 
                          fontWeight: 900,
                          transition: "all 0.15s",
                          textTransform: "uppercase",
                          letterSpacing: "0.5px"
                        }}
                        onMouseEnter={(e) => {
                          e.currentTarget.style.borderStyle = "solid";
                          e.currentTarget.style.backgroundColor = "#f4f4f5";
                        }}
                        onMouseLeave={(e) => {
                          e.currentTarget.style.borderStyle = "dashed";
                          e.currentTarget.style.backgroundColor = "#ffffff";
                        }}
                      >
                        {lk.txt}
                      </div>
                    ))}
                  </div>
                </div>

                {/* ── Talk to Real Person CTA ── */}
                <div
                  onClick={() => {
                    if ((window as any).Tawk_API && (window as any).Tawk_API.maximize) {
                      (window as any).Tawk_API.maximize();
                    }
                  }}
                  style={{
                    cursor: "pointer",
                    backgroundColor: "#000000",
                    border: "2px solid #000000",
                    borderRadius: "0px",
                    padding: "14px 16px",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: "10px",
                    boxShadow: "4px 4px 0px #71717a",
                    transition: "all 0.15s",
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.transform = "translate(-2px, -2px)";
                    e.currentTarget.style.boxShadow = "6px 6px 0px #71717a";
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.transform = "none";
                    e.currentTarget.style.boxShadow = "4px 4px 0px #71717a";
                  }}
                >
                  <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                    <div style={{
                      width: "32px",
                      height: "32px",
                      borderRadius: "50%",
                      backgroundColor: "#ffffff",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      fontSize: "16px",
                      flexShrink: 0,
                    }}></div>
                    <div>
                      <div style={{ fontSize: "12px", fontWeight: 900, color: "#ffffff", textTransform: "uppercase", letterSpacing: "0.5px" }}>{t("chatbot.talk_real_person")}</div>
                      <div style={{ fontSize: "10px", color: "#a1a1aa", marginTop: "2px" }}>{t("chatbot.chat_live_sub")}</div>
                    </div>
                  </div>
                  <div style={{ fontSize: "18px", color: "#ffffff" }}>→</div>

                </div>

              </div>
            ) : (
              /* Chat Tab */
              <div style={{ display: "flex", flexDirection: "column", height: "100%", justifyContent: "space-between" }}>
                {/* Message Log */}
                <div ref={chatContentAreaRef} className="chat-content-area" style={{ 
                  flex: 1, 
                  overflowY: "auto", 
                  display: "flex", 
                  flexDirection: "column", 
                  gap: "14px", 
                  paddingBottom: "12px"
                }}>
                  {messages.map((msg) => (
                    <div 
                      key={msg.id} 
                      style={{
                        display: "flex",
                        flexDirection: "column",
                        alignItems: msg.sender === "user" ? "flex-end" : "flex-start",
                      }}
                    >
                      {/* Message Bubble */}
                      <div style={{
                        maxWidth: "85%",
                        backgroundColor: msg.sender === "user" ? "#000000" : "#ffffff",
                        color: msg.sender === "user" ? "#ffffff" : "#000000",
                        padding: "12px 16px",
                        borderRadius: "0px",
                        fontSize: "12.5px",
                        lineHeight: "1.6",
                        boxShadow: msg.sender === "user" ? "4px 4px 0px #71717a" : "4px 4px 0px #000000",
                        border: "2px solid #000000",
                      }}>
                        {msg.text}
                      </div>

                      {/* Render Interactive Cards inline in the message log */}
                      {msg.sender === "bot" && msg.cardType === "pricing" && renderPricingCard()}
                      {msg.sender === "bot" && msg.cardType === "install_steps" && renderInstallCard()}

                      {/* Rating Feedback Buttons */}
                      {msg.sender === "bot" && msg.hasFeedback && msg.feedbackGiven === null && (
                        <div style={{
                          display: "flex",
                          gap: "6px",
                          marginTop: "8px",
                          paddingLeft: "2px"
                        }}>
                          <button
                            onClick={() => handleFeedback(msg.id, "positive")}
                            title={t("chatbot.helpful")}
                            style={{
                              border: "2px solid #000000",
                              borderRadius: "0px",
                              backgroundColor: "#ffffff",
                              padding: "5px 12px",
                              fontSize: "11px",
                              cursor: "pointer",
                              display: "flex",
                              alignItems: "center",
                              gap: "4px",
                              color: "#000000",
                              fontWeight: 900,
                              textTransform: "uppercase",
                              transition: "all 0.15s"
                            }}
                            onMouseEnter={(e) => {
                              e.currentTarget.style.backgroundColor = "#000000";
                              e.currentTarget.style.color = "#ffffff";
                            }}
                            onMouseLeave={(e) => {
                              e.currentTarget.style.backgroundColor = "#ffffff";
                              e.currentTarget.style.color = "#000000";
                            }}
                          >
                             Yes
                          </button>
                          <button
                            onClick={() => handleFeedback(msg.id, "negative")}
                            title={t("chatbot.not_helpful")}
                            style={{
                              border: "2px solid #000000",
                              borderRadius: "0px",
                              backgroundColor: "#ffffff",
                              padding: "5px 12px",
                              fontSize: "11px",
                              cursor: "pointer",
                              display: "flex",
                              alignItems: "center",
                              gap: "4px",
                              color: "#000000",
                              fontWeight: 900,
                              textTransform: "uppercase",
                              transition: "all 0.15s"
                            }}
                            onMouseEnter={(e) => {
                              e.currentTarget.style.backgroundColor = "#000000";
                              e.currentTarget.style.color = "#ffffff";
                            }}
                            onMouseLeave={(e) => {
                              e.currentTarget.style.backgroundColor = "#ffffff";
                              e.currentTarget.style.color = "#000000";
                            }}
                          >
                             No
                          </button>
                        </div>
                      )}
                    </div>
                  ))}

                  {/* Typing Indicator */}
                  {isTyping && (
                    <div style={{ display: "flex", justifyContent: "flex-start" }}>
                      <div style={{
                        backgroundColor: "#ffffff",
                        padding: "10px 14px",
                        borderRadius: "0px",
                        border: "2px solid #000000",
                        display: "flex",
                        gap: "4px",
                        alignItems: "center",
                        boxShadow: "3px 3px 0px #000000"
                      }}>
                        <div className="dot" style={{ width: "5px", height: "5px", backgroundColor: "#000000", borderRadius: "50%", animation: "bounce 1.4s infinite ease-in-out both" }}></div>
                        <div className="dot" style={{ width: "5px", height: "5px", backgroundColor: "#000000", borderRadius: "50%", animation: "bounce 1.4s infinite ease-in-out both", animationDelay: "0.2s" }}></div>
                        <div className="dot" style={{ width: "5px", height: "5px", backgroundColor: "#000000", borderRadius: "50%", animation: "bounce 1.4s infinite ease-in-out both", animationDelay: "0.4s" }}></div>
                      </div>
                    </div>
                  )}
                </div>

                {/* Bottom Navigation & Suggestion Chips */}
                <div style={{
                  borderTop: "2px solid #000000",
                  paddingTop: "12px",
                  display: "flex",
                  flexDirection: "column",
                  gap: "10px",
                  backgroundColor: "#ffffff",
                  position: "relative"
                }}>
                  {/* Floating Auto-suggestions list above input */}
                  {searchSuggestions.length > 0 && (
                    <div style={{
                      position: "absolute",
                      bottom: "100%",
                      left: 0,
                      right: 0,
                      backgroundColor: "#ffffff",
                      border: "2px solid #000000",
                      borderRadius: "0px",
                      boxShadow: "0 -4px 15px rgba(0,0,0,0.1)",
                      padding: "8px",
                      zIndex: 100,
                      display: "flex",
                      flexDirection: "column",
                      gap: "4px"
                    }}>
                      <div style={{ fontSize: "9px", fontWeight: 900, color: "#71717a", padding: "2px 6px", letterSpacing: "0.5px", textTransform: "uppercase" }}>{t("chatbot.suggested_questions")}</div>
                      {searchSuggestions.map((q, idx) => (
                        <div
                          key={idx}
                          onClick={() => selectKbQuestion(q)}
                          style={{
                            padding: "6px 8px",
                            fontSize: "12px",
                            color: "#000000",
                            cursor: "pointer",
                            borderRadius: "0px",
                            transition: "background 0.15s",
                            fontWeight: 800
                          }}
                          onMouseEnter={(e) => e.currentTarget.style.backgroundColor = "#f4f4f5"}
                          onMouseLeave={(e) => e.currentTarget.style.backgroundColor = "transparent"}
                        >
                           {q}
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Suggestion Chips */}
                  <div className="custom-scroll" style={{
                    display: "flex",
                    flexDirection: "row",
                    gap: "8px",
                    overflowX: "auto",
                    overflowY: "hidden",
                    padding: "4px 0",
                    whiteSpace: "nowrap",
                    scrollbarWidth: "none",
                    msOverflowStyle: "none",
                  }}>
                    {renderSuggestionChips().map((chip, idx) => (
                      <button
                        key={idx}
                        onClick={chip.action}
                        style={{
                          backgroundColor: "#ffffff",
                          border: "2px solid #000000",
                          borderRadius: "0px",
                          padding: "6px 12px",
                          fontSize: "11px",
                          color: "#000000",
                          cursor: "pointer",
                          transition: "all 0.15s",
                          fontWeight: 900,
                          textTransform: "uppercase",
                          letterSpacing: "0.5px"
                        }}
                        onMouseEnter={(e) => {
                          e.currentTarget.style.backgroundColor = "#000000";
                          e.currentTarget.style.color = "#ffffff";
                          e.currentTarget.style.transform = "translateY(-1px)";
                        }}
                        onMouseLeave={(e) => {
                          e.currentTarget.style.backgroundColor = "#ffffff";
                          e.currentTarget.style.color = "#000000";
                          e.currentTarget.style.transform = "none";
                        }}
                      >
                        {chip.label}
                      </button>
                    ))}
                  </div>

                  {/* Custom Search Form */}
                  <form onSubmit={handleCustomSubmit} style={{
                    display: "flex",
                    gap: "8px",
                  }}>
                    <input
                      type="text"
                      value={inputValue}
                      onChange={handleInputChange}
                      placeholder={t("chatbot.placeholder")}
                      style={{
                        flex: 1,
                        padding: "10px 14px",
                        borderRadius: "0px",
                        border: "2px solid #000000",
                        fontSize: "12.5px",
                        outline: "none",
                        transition: "all 0.15s",
                        backgroundColor: "#ffffff",
                        color: "#000000"
                      }}
                      onFocus={(e) => {
                        e.target.style.boxShadow = "3px 3px 0px #000000";
                      }}
                      onBlur={(e) => {
                        e.target.style.boxShadow = "none";
                      }}
                    />
                    <button
                      type="submit"
                      style={{
                        backgroundColor: "#000000",
                        color: "white",
                        border: "2px solid #000000",
                        borderRadius: "0px",
                        width: "38px",
                        height: "38px",
                        cursor: "pointer",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        transition: "all 0.15s",
                      }}
                      onMouseEnter={(e) => {
                        e.currentTarget.style.backgroundColor = "#ffffff";
                        e.currentTarget.style.transform = "scale(1.05)";
                        const img = e.currentTarget.querySelector("img");
                        if (img) img.style.filter = "none";
                      }}
                      onMouseLeave={(e) => {
                        e.currentTarget.style.backgroundColor = "#000000";
                        e.currentTarget.style.transform = "none";
                        const img = e.currentTarget.querySelector("img");
                        if (img) img.style.filter = "brightness(0) invert(1)";
                      }}
                    >
                      <img src={paperPlaneIcon} alt="Send" style={{ width: "14px", height: "14px", filter: "brightness(0) invert(1)", transition: "filter 0.15s" }} />
                    </button>
                  </form>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Floating Launcher Button (Editorial Brutalist Black and White) */}
      {!isOpen && (
        <button
          onClick={() => {
            setIsOpen(true);
            setShowTeaser(false);
            playNotificationSound();
          }}
          style={{
            width: "100px",
            height: "100px",
            backgroundColor: "transparent",
            border: "none",
            cursor: "pointer",
            position: "fixed",
            bottom: "24px",
            right: "24px",
            zIndex: 99999,
            padding: 0,
            outline: "none",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            transition: "transform 0.15s cubic-bezier(0.16, 1, 0.3, 1)",
          }}
          onMouseEnter={(e) => {
            e.currentTarget.style.transform = "scale(1.08) translate(-2px, -2px)";
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.transform = "none";
          }}
        >
          <svg width="100" height="100" viewBox="0 0 100 100" style={{ overflow: "visible" }}>
            <defs>
              <style dangerouslySetInnerHTML={{ __html: `
                @import url('https://fonts.googleapis.com/css2?family=Fredoka:wght@700&display=swap');
                .launcher-text {
                  font-family: 'Fredoka', 'Comfortaa', sans-serif;
                  font-weight: 700;
                  font-size: 14px;
                  letter-spacing: 0.5px;
                }
              `}} />
            </defs>

            {/* Text Arc Path */}
            <path id="launcherTextPath" d="M 12,44 A 42,42 0 0,1 88,44" fill="none" />

            {/* Text Drop Shadow (offset black) */}
            <text className="launcher-text" fill="#000000">
              {/* @ts-ignore */}
              <textPath href="#launcherTextPath" startOffset="50%" textAnchor="middle">
                We Are Here!
              </textPath>
            </text>
            
            {/* Text Stroke Outline (behind fill) */}
            <text className="launcher-text" transform="translate(-1, -1)">
              {/* @ts-ignore */}
              <textPath href="#launcherTextPath" startOffset="50%" textAnchor="middle" stroke="#ffffff" strokeWidth="4" strokeLinejoin="round" fill="#ffffff">
                We Are Here!
              </textPath>
            </text>
            
            {/* Text Actual Fill (black) */}
            <text className="launcher-text" transform="translate(-1, -1)" fill="#000000">
              {/* @ts-ignore */}
              <textPath href="#launcherTextPath" startOffset="50%" textAnchor="middle">
                We Are Here!
              </textPath>
            </text>

            {/* 3D Shadow Circle */}
            <circle cx="53" cy="61" r="25" fill="#000000" />
            
            {/* Main Circle White Border */}
            <circle cx="50" cy="58" r="26" fill="#ffffff" />
            
            {/* Main Circle Black Center */}
            <circle cx="50" cy="58" r="24" fill="#000000" />

            {/* Chat Bubble Icon */}
            <g transform="translate(36, 44)">
              <path
                d="M14,4 C8.5,4 4,8.5 4,14 C4,17.1 5.4,19.8 7.7,21.6 L5,28 L12.2,24.4 C12.8,24.8 13.4,25 14,25 C19.5,25 24,20.5 24,14 C24,8.5 19.5,4 14,4 Z"
                fill="#ffffff"
              />
              <path
                d="M10.5,15 Q14,19 17.5,15"
                stroke="#000000"
                strokeWidth="2.5"
                strokeLinecap="round"
                fill="none"
              />
            </g>
          </svg>
        </button>
      )}

      {/* Bounce keyframe stylesheet */}
      <style dangerouslySetInnerHTML={{ __html: `
        @keyframes bounce {
          0%, 80%, 100% { transform: scale(0); }
          40% { transform: scale(1.0); }
        }
        @keyframes wave {
          0% { transform: rotate( 0.0deg) }
          10% { transform: rotate(14.0deg) }
          20% { transform: rotate(-8.0deg) }
          30% { transform: rotate(14.0deg) }
          40% { transform: rotate(-4.0deg) }
          50% { transform: rotate(10.0deg) }
          60% { transform: rotate( 0.0deg) }
          100% { transform: rotate( 0.0deg) }
        }
        .waving-hand {
          animation: wave 2.5s infinite;
          transform-origin: 70% 70%;
          display: inline-block;
        }
        @keyframes teaserSlideIn {
          from { opacity: 0; transform: translateY(15px); }
          to { opacity: 1; transform: translateY(0); }
        }
        @keyframes teaserTextFade {
          from { opacity: 0; transform: translateY(3px); }
          to { opacity: 1; transform: translateY(0); }
        }
        @keyframes windowScaleIn {
          from { opacity: 0; transform: scale(0.97) translateY(10px); }
          to { opacity: 1; transform: scale(1) translateY(0); }
        }
        @keyframes pulseWhite {
          0% { box-shadow: 0 0 4px rgba(255, 255, 255, 0.4); }
          100% { box-shadow: 0 0 10px rgba(255, 255, 255, 1); }
        }
        .chat-spinner {
          border: 2px solid rgba(255, 255, 255, 0.3);
          border-top: 2px solid #ffffff;
          border-radius: 50%;
          width: 12px;
          height: 12px;
          animation: spin 0.8s linear infinite;
          margin-left: 4px;
        }
        @keyframes spin {
          to { transform: rotate(360deg); }
        }
        .chat-content-area {
          scroll-behavior: smooth !important;
        }
        /* Custom thin premium scrollbar for everything inside the chatbot */
        #chatbot-root *::-webkit-scrollbar {
          width: 5px !important;
          height: 5px !important;
        }
        #chatbot-root *::-webkit-scrollbar-track {
          background: transparent !important;
        }
        #chatbot-root *::-webkit-scrollbar-thumb {
          background-color: #27272a !important;
          border-radius: 0px !important;
        }
        #chatbot-root *::-webkit-scrollbar-thumb:hover {
          background-color: #000000 !important;
        }
        #chatbot-root * {
          scrollbar-width: thin !important;
          scrollbar-color: #27272a transparent !important;
        }
        /* Hide scrollbars for chips */
        .custom-scroll::-webkit-scrollbar {
          display: none !important;
        }
      `}} />
    </div>
  );
}
