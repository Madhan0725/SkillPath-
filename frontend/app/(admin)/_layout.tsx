import { Drawer } from 'expo-router/drawer';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../../src/theme/darkTheme';

export default function AdminLayout() {
  return (
    <Drawer
      screenOptions={{
        headerShown: true,
        headerStyle: {
          backgroundColor: colors.surface,
          borderBottomColor: colors.border,
          borderBottomWidth: 1,
        },
        headerTintColor: colors.text,
        drawerStyle: {
          backgroundColor: colors.surface,
          width: 250,
        },
        drawerActiveTintColor: colors.warning,
        drawerInactiveTintColor: colors.textMuted,
        drawerLabelStyle: { fontSize: 14, fontWeight: '500' },
      }}
    >
      <Drawer.Screen
        name="dashboard"
        options={{ title: 'Dashboard', drawerIcon: ({ color }) => <Ionicons name="speedometer" size={22} color={color} /> }}
      />
      <Drawer.Screen
        name="users"
        options={{ title: 'Users', drawerIcon: ({ color }) => <Ionicons name="people" size={22} color={color} /> }}
      />
      <Drawer.Screen
        name="mentors"
        options={{ title: 'Mentors', drawerIcon: ({ color }) => <Ionicons name="person-circle" size={22} color={color} /> }}
      />
      <Drawer.Screen
        name="roles"
        options={{ title: 'Roles', drawerIcon: ({ color }) => <Ionicons name="shield" size={22} color={color} /> }}
      />
      <Drawer.Screen
        name="skills"
        options={{ title: 'Skills', drawerIcon: ({ color }) => <Ionicons name="flash" size={22} color={color} /> }}
      />
      <Drawer.Screen
        name="broadcast"
        options={{ title: 'Broadcast', drawerIcon: ({ color }) => <Ionicons name="megaphone" size={22} color={color} /> }}
      />
      <Drawer.Screen
        name="allocation"
        options={{ title: 'Allocations', drawerIcon: ({ color }) => <Ionicons name="git-network" size={22} color={color} /> }}
      />
      <Drawer.Screen
        name="chats"
        options={{ title: 'Chat Monitor', drawerIcon: ({ color }) => <Ionicons name="chatbubbles" size={22} color={color} /> }}
      />
    </Drawer>
  );
}
