import { createContext, useContext, useEffect, useState, type ReactNode } from "react";

type Lang = "en" | "pt";
const dict: Record<string, { pt: string }> = {
  "AI CFO Chat": { pt: "Chat CFO IA" },
  Projects: { pt: "Projetos" },
  "Financial Models": { pt: "Modelos Financeiros" },
  Valuation: { pt: "Avaliação" },
  "Scenario Analysis": { pt: "Análise de Cenários" },
  "Model Auditor": { pt: "Auditor de Modelos" },
  "Knowledge Base": { pt: "Base de Conhecimento" },
  "Portfolio Dashboard": { pt: "Painel de Portfólio" },
  "German Power Market": { pt: "Mercado Elétrico Alemão" },
  "Business Plans": { pt: "Planos de Negócio" },
  "Sign out": { pt: "Sair" },
  "New project": { pt: "Novo projeto" },
  "Run valuation": { pt: "Executar avaliação" },
  "Save assumptions": { pt: "Salvar premissas" },
  Assumptions: { pt: "Premissas" },
  Results: { pt: "Resultados" },
  "Run history": { pt: "Histórico" },
  "Export Excel": { pt: "Exportar Excel" },
  Planned: { pt: "Planejado" },
  "Not run": { pt: "Não executado" },
  Running: { pt: "Executando" },
  Valid: { pt: "Válido" },
  "Engine error": { pt: "Erro do motor" },
  Stale: { pt: "Desatualizado" },
  Send: { pt: "Enviar" },
};

type Prefs = { lang: Lang; setLang: (l: Lang) => void; dark: boolean; setDark: (d: boolean) => void; t: (k: string) => string };
const Ctx = createContext<Prefs | null>(null);

export function PrefsProvider({ children }: { children: ReactNode }) {
  const [lang, setLang] = useState<Lang>("en");
  const [dark, setDark] = useState(false);
  useEffect(() => {
    setLang((localStorage.getItem("cfo-lang") as Lang) || "en");
    setDark(localStorage.getItem("cfo-dark") === "1");
  }, []);
  useEffect(() => {
    document.documentElement.classList.toggle("dark", dark);
    localStorage.setItem("cfo-dark", dark ? "1" : "0");
  }, [dark]);
  useEffect(() => {
    localStorage.setItem("cfo-lang", lang);
    document.documentElement.lang = lang;
  }, [lang]);
  const t = (k: string) => (lang === "pt" ? dict[k]?.pt ?? k : k);
  return <Ctx.Provider value={{ lang, setLang, dark, setDark, t }}>{children}</Ctx.Provider>;
}

export function usePrefs() {
  const c = useContext(Ctx);
  if (!c) throw new Error("PrefsProvider missing");
  return c;
}
