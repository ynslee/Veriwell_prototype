import { Tabs } from "expo-router";

import { TabIcon } from "../../components/TabIcon";
import { colors } from "../../constants/theme";

export default function TabsLayout() {
  return (
    <Tabs
      initialRouteName="today"
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.textMuted,
        tabBarLabelStyle: {
          fontSize: 12,
          fontWeight: "800",
        },
        tabBarStyle: {
          backgroundColor: colors.surface,
          borderTopColor: colors.border,
          height: 82,
          paddingHorizontal: 10,
          boxShadow: "0px -8px 18px rgba(16, 24, 40, 0.08)"
        }
      }}
    >
      <Tabs.Screen
        name="today"
        options={{
          tabBarIcon: ({ color, focused }) => (
            <TabIcon color={color} focused={focused} name="home" />
          ),
          title: "Home"
        }}
      />
      <Tabs.Screen
        name="history"
        options={{
          tabBarIcon: ({ color, focused }) => (
            <TabIcon color={color} focused={focused} name="review" />
          ),
          title: "Review"
        }}
      />
      <Tabs.Screen
        name="add"
        options={{
          tabBarAccessibilityLabel: "Add",
          tabBarIcon: ({ color, focused }) => (
            <TabIcon color={color} focused={focused} name="add" />
          ),
          tabBarLabel: "",
          title: "Add"
        }}
      />
      <Tabs.Screen
        name="coach"
        options={{
          tabBarIcon: ({ color, focused }) => (
            <TabIcon color={color} focused={focused} name="coach" />
          ),
          tabBarItemStyle: { opacity: 0.48 },
          title: "Coach"
        }}
      />
      <Tabs.Screen
        name="settings"
        options={{
          tabBarIcon: ({ color, focused }) => (
            <TabIcon color={color} focused={focused} name="care" />
          ),
          title: "Care"
        }}
      />
      <Tabs.Screen
        name="medications"
        options={{
          href: null,
          title: "Medications"
        }}
      />
    </Tabs>
  );
}
