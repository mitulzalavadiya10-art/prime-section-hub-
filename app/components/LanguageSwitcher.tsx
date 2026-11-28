import { useState, useCallback, useEffect } from "react";
import { Popover, ActionList } from "@shopify/polaris";
import { useTranslation } from "react-i18next";
import { SUPPORTED_LANGUAGES } from "../locales/i18n";

interface LanguageSwitcherProps {
  compact?: boolean;
  inverted?: boolean;
}

export default function LanguageSwitcher({ compact = false, inverted = false }: LanguageSwitcherProps) {
  const { i18n } = useTranslation();
  const [popoverActive, setPopoverActive] = useState(false);
  const [currentLangCode, setCurrentLangCode] = useState(i18n.language || "en");

  useEffect(() => {
    const handleLangChange = (lng: string) => {
      setCurrentLangCode(lng.split("-")[0]);
    };
    i18n.on("languageChanged", handleLangChange);
    return () => {
      i18n.off("languageChanged", handleLangChange);
    };
  }, [i18n]);

  const togglePopoverActive = useCallback(
    () => setPopoverActive((prev) => !prev),
    []
  );

  const handleSelectLanguage = (code: string) => {
    i18n.changeLanguage(code);
    setCurrentLangCode(code);
    localStorage.setItem("prime_section_hub_language", code);
    setPopoverActive(false);
  };

  const currentLang = SUPPORTED_LANGUAGES.find(
    (l) => l.code === currentLangCode || currentLangCode.startsWith(l.code)
  ) || SUPPORTED_LANGUAGES[0];

  const actionListItems = SUPPORTED_LANGUAGES.map((lang) => ({
    content: `${lang.flag} ${lang.label}`,
    active: currentLang.code === lang.code,
    onAction: () => handleSelectLanguage(lang.code),
  }));

  const activator = (
    <button
      type="button"
      onClick={togglePopoverActive}
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: "6px",
        padding: "6px 14px",
        borderRadius: "20px",
        fontSize: "13px",
        fontWeight: "700",
        cursor: "pointer",
        transition: "all 0.2s ease-in-out",
        border: inverted ? "1.5px solid rgba(255, 255, 255, 0.45)" : "1.5px solid #d1d5db",
        backgroundColor: inverted ? "rgba(255, 255, 255, 0.18)" : "#ffffff",
        color: inverted ? "#ffffff" : "#111827",
        boxShadow: inverted ? "0 2px 8px rgba(0,0,0,0.3)" : "0 1px 3px rgba(0,0,0,0.08)",
        backdropFilter: inverted ? "blur(8px)" : "none",
        WebkitBackdropFilter: inverted ? "blur(8px)" : "none",
      }}
      onMouseEnter={(e) => {
        e.currentTarget.style.backgroundColor = inverted ? "rgba(255, 255, 255, 0.3)" : "#f9fafb";
        e.currentTarget.style.borderColor = inverted ? "#ffffff" : "#9ca3af";
      }}
      onMouseLeave={(e) => {
        e.currentTarget.style.backgroundColor = inverted ? "rgba(255, 255, 255, 0.18)" : "#ffffff";
        e.currentTarget.style.borderColor = inverted ? "rgba(255, 255, 255, 0.45)" : "#d1d5db";
      }}
    >
      <span>{currentLang.flag}</span>
      <span>{compact ? currentLang.code.toUpperCase() : currentLang.label}</span>
      <span style={{ fontSize: "10px", marginLeft: "2px", opacity: 0.85 }}>▾</span>
    </button>
  );

  return (
    <Popover
      active={popoverActive}
      activator={activator}
      onClose={togglePopoverActive}
      autofocusTarget="first-node"
    >
      <div style={{ minWidth: "170px", padding: "6px" }}>
        <ActionList actionRole="menuitem" items={actionListItems} />
      </div>
    </Popover>
  );
}

