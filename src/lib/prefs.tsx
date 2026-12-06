import { createContext, ReactNode, useContext, useEffect, useState } from "react";
import { storage } from "./storage";

export type ThemeMode = "system" | "light" | "dark";

type Prefs = { themeMode: ThemeMode; setThemeMode: (m: ThemeMode) => void };

const PrefsContext = createContext<Prefs>({ themeMode: "system", setThemeMode: () => {} });
export const usePrefs = () => useContext(PrefsContext);

export function PrefsProvider({ children }: { children: ReactNode }) {
  const [themeMode, setMode] = useState<ThemeMode>("system");
  useEffect(() => {
    storage.get("prefs.theme").then((v) => {
      if (v === "light" || v === "dark" || v === "system") setMode(v);
    });
  }, []);
  const setThemeMode = (m: ThemeMode) => {
    setMode(m);
    void storage.set("prefs.theme", m);
  };
  return <PrefsContext.Provider value={{ themeMode, setThemeMode }}>{children}</PrefsContext.Provider>;
}
