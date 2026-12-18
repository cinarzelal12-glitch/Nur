import { Tabs } from 'expo-router/js-tabs';

import { TabBar } from '@/design/components/TabBar';

/**
 * Alt sekmeler. Android geri tuşu: başka bir sekmedeyken önce Ana sayfa'ya döner,
 * Ana sayfa'da uygulamadan çıkar (backBehavior: firstRoute).
 */
export default function TabsLayout() {
  return (
    <Tabs backBehavior="firstRoute" screenOptions={{ headerShown: false }} tabBar={(props) => <TabBar {...props} />}>
      <Tabs.Screen name="index" />
      <Tabs.Screen name="zikirmatik" />
      <Tabs.Screen name="namaz" />
      <Tabs.Screen name="takvim" />
      <Tabs.Screen name="ayet" />
    </Tabs>
  );
}
