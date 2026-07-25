import { useNavigation } from '@react-navigation/native';
import type { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';
import { HuskScanScreen } from './Dashboard/Scanner';
import type { TabParamList } from '../navigation/types';

/** Tab wrapper — scanner currently expects an onBack callback. */
export function ScanScreen() {
  const navigation = useNavigation<BottomTabNavigationProp<TabParamList>>();
  return <HuskScanScreen onBack={() => navigation.navigate('Home')} />;
}
