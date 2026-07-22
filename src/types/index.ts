export type HuskGrade = 'A' | 'B' | 'C' | null;

export type HuskUseCase = 'biochar' | 'feed' | 'other' | null;

export type AppScreen = 'splash' | 'home';

export type ScanResult = {
  grade: HuskGrade;
  useCases: HuskUseCase[];
  confidence: number | null;
  imageUri: string | null;
};

export type AppState = {
  currentScreen: AppScreen;
  isSplashVisible: boolean;
  scanResult: ScanResult;
};
