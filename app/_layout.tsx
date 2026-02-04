import { AppProvider } from '@/src/context/AppContext';
import { Stack } from "expo-router";
import '../global.css';

export default function RootLayout() {
  return (
    <AppProvider>
      <Stack screenOptions={{ headerShown: false }} />
    </AppProvider>
  );
}
