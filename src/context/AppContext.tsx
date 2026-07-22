import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import type { AppScreen, AppState, ScanResult } from '../types';

type AppContextValue = AppState & {
  hideSplash: () => void;
  setScreen: (screen: AppScreen) => void;
  setScanResult: (result: Partial<ScanResult>) => void;
  resetScan: () => void;
};

const initialScanResult: ScanResult = {
  grade: null,
  useCases: [],
  confidence: null,
  imageUri: null,
};

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: ReactNode }) {
  const [currentScreen, setCurrentScreen] = useState<AppScreen>('splash');
  const [isSplashVisible, setIsSplashVisible] = useState(true);
  const [scanResult, setScanResultState] = useState<ScanResult>(initialScanResult);

  const hideSplash = useCallback(() => {
    setIsSplashVisible(false);
    setCurrentScreen('home');
  }, []);

  const setScreen = useCallback((screen: AppScreen) => {
    setCurrentScreen(screen);
  }, []);

  const setScanResult = useCallback((result: Partial<ScanResult>) => {
    setScanResultState((prev) => ({ ...prev, ...result }));
  }, []);

  const resetScan = useCallback(() => {
    setScanResultState(initialScanResult);
  }, []);

  const value = useMemo(
    () => ({
      currentScreen,
      isSplashVisible,
      scanResult,
      hideSplash,
      setScreen,
      setScanResult,
      resetScan,
    }),
    [
      currentScreen,
      isSplashVisible,
      scanResult,
      hideSplash,
      setScreen,
      setScanResult,
      resetScan,
    ],
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error('useApp must be used within an AppProvider');
  }
  return context;
}
