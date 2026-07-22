import { ImageSourcePropType } from 'react-native';

export type OnboardingSlide = {
  id: string;
  image: ImageSourcePropType;
  headline: string;
  subtitle: string;
};

export const ONBOARDING_SLIDES: OnboardingSlide[] = [
  {
    id: 'valorize',
    image: require('../../assets/images/onboarding-farmer.png'),
    headline: 'YOUR HUSKS,\nVALORIZED.',
    subtitle:
      'Scan cocoa pod husks, get AI grades A–C, and unlock uses like biochar, feed, and more.',
  },
  {
    id: 'value',
    image: require('../../assets/images/onboarding-farmer-2.png'),
    headline: 'WASTE INTO\nVALUE.',
    subtitle:
      'Match graded husks to biochar, animal feed, and buyers in the marketplace.',
  },
  {
    id: 'grade',
    image: require('../../assets/images/onboarding-farmer-scan.png'),
    headline: 'SCAN. GRADE.\nCLASSIFY.',
    subtitle:
      'Point your camera at a husk and Husker AI predicts grade quality in seconds.',
  },
];
