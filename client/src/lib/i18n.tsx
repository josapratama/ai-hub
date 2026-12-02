import React, { createContext, useContext, useEffect, useState } from "react";

export type LangCode = "id" | "en" | "ja";

interface I18nContextValue {
  lang: LangCode;
  setLang: (lang: LangCode) => void;
  t: (key: string, fallback?: string) => string;
}

const I18nContext = createContext<I18nContextValue>({
  lang: "id",
  setLang: () => {},
  t: (_k, fallback) => fallback || "",
});

function getNested(obj: any, path: string): string | undefined {
  if (!obj) return undefined;
  if (typeof obj[path] === "string") return obj[path];
  const parts = path.split(".");
  let cur = obj;
  for (const p of parts) {
    if (cur && typeof cur === "object" && p in cur) {
      cur = cur[p];
    } else {
      return undefined;
    }
  }
  return typeof cur === "string" ? cur : undefined;
}

export function I18nProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<LangCode>(() => {
    const saved = localStorage.getItem("ai_hub_lang");
    return saved === "en" || saved === "ja" || saved === "id" ? saved : "id";
  });
  const [dict, setDict] = useState<Record<string, any>>({});

  useEffect(() => {
    let active = true;
    fetch(`/locales/${lang}.json`)
      .then((r) => (r.ok ? r.json() : {}))
      .then((data) => {
        if (active && data && typeof data === "object") setDict(data);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [lang]);

  const setLang = (next: LangCode) => {
    localStorage.setItem("ai_hub_lang", next);
    setLangState(next);
  };

  const t = (key: string, fallback?: string) => {
    return getNested(dict, key) || fallback || key;
  };

  return (
    <I18nContext.Provider value={{ lang, setLang, t }}>
      {children}
    </I18nContext.Provider>
  );
}

export function useI18n() {
  return useContext(I18nContext);
}
