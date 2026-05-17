import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { getSetting, setSetting } from "../lib/api";

interface AppContextValue {
  /** Increments on every data mutation so all pages know to re-fetch. */
  refreshKey: number;
  invalidate: () => void;
  currency: string;
  setCurrency: (c: string) => void;
}

const AppContext = createContext<AppContextValue>({
  refreshKey: 0,
  invalidate: () => {},
  currency: "USD",
  setCurrency: () => {},
});

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [refreshKey, setRefreshKey] = useState(0);
  const [currency, setCurrencyState] = useState("USD");

  useEffect(() => {
    getSetting("currency")
      .then((v) => { if (v) setCurrencyState(v); })
      .catch(() => {});
  }, []);

  const invalidate = useCallback(() => setRefreshKey((k) => k + 1), []);

  const setCurrency = useCallback((c: string) => {
    setCurrencyState(c);
    setSetting("currency", c).catch(() => {});
  }, []);

  return (
    <AppContext.Provider value={{ refreshKey, invalidate, currency, setCurrency }}>
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  return useContext(AppContext);
}
