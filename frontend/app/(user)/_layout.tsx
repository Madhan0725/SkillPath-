import { Tabs } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { colors, radius } from '../../src/theme/darkTheme';

export default function UserLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarStyle: {
          backgroundColor: colors.surface,
          borderTopColor: colors.border,
          borderTopWidth: 1,
          paddingBottom: 6,
          paddingTop: 6,
          height: 62,
        },
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.textMuted,
        tabBarLabelStyle: { fontSize: 11, fontWeight: '500' },
      }}
    >
      <Tabs.Screen
        name="dashboard"
        options={{ title: 'Home', tabBarIcon: ({ color }) => <Ionicons name="home" size={22} color={color} /> }}
      />
      <Tabs.Screen
        name="tasks"
        options={{ title: 'Tasks', tabBarIcon: ({ color }) => <Ionicons name="checkmark-circle" size={22} color={color} /> }}
      />
      <Tabs.Screen
        name="roadmap"
        options={{ title: 'Roadmap', tabBarIcon: ({ color }) => <Ionicons name="map" size={22} color={color} /> }}
      />
      <Tabs.Screen
        name="exam"
        options={{ title: 'Exam', tabBarIcon: ({ color }) => <Ionicons name="document-text" size={22} color={color} /> }}
      />
      <Tabs.Screen
        name="chat"
        options={{ title: 'Chat', tabBarIcon: ({ color }) => <Ionicons name="chatbubbles" size={22} color={color} /> }}
      />
      <Tabs.Screen name="certificate" options={{ href: null }} />
      <Tabs.Screen name="risk" options={{ href: null }} />
      <Tabs.Screen name="notifications" options={{ href: null }} />
    </Tabs>
  );
}
