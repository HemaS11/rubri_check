import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';

interface DemoModeContextValue {
  isDemoMode: boolean;
  setDemoMode: (value: boolean) => void;
  toggleDemoMode: () => void;
}

const STORAGE_KEY = 'rubricheck:demo-mode';

const DemoModeContext = createContext<DemoModeContextValue | undefined>(undefined);

export function DemoModeProvider({ children }: { children: ReactNode }) {
  const [isDemoMode, setIsDemoMode] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      return saved === null ? true : saved === 'true';
    } catch {
      return true;
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, String(isDemoMode));
    } catch {
      // Ignore storage failures in restricted browser environments.
    }
  }, [isDemoMode]);

  const toggleDemoMode = () => setIsDemoMode((prev) => !prev);

  return (
    <DemoModeContext.Provider
      value={{
        isDemoMode,
        setDemoMode: setIsDemoMode,
        toggleDemoMode,
      }}
    >
      {children}
    </DemoModeContext.Provider>
  );
}

export function useDemoMode(): DemoModeContextValue {
  const context = useContext(DemoModeContext);
  if (!context) {
    throw new Error('useDemoMode must be used within a DemoModeProvider');
  }
  return context;
}
