import { Tabs, router } from "expo-router";

import { TabIcon } from "../../components/TabIcon";
import { AppTabBar } from "../../components/AppTabBar";
import { ScreenSafeAreaEdgesContext } from "../../components/ScreenContainer";
import { colors } from "../../constants/theme";

export const unstable_settings = { anchor: "today" };

export default function TabsLayout() {
  return (
    <ScreenSafeAreaEdgesContext value={["top", "right", "left"]}>
      <Tabs
        backBehavior="initialRoute"
        tabBar={(props) => <AppTabBar {...props} />}
        screenOptions={{
          headerShown: false,
          tabBarActiveTintColor: colors.primary,
          tabBarInactiveTintColor: colors.textMuted,
        }}
      >
        <Tabs.Screen
          name="today"
          options={{
            tabBarIcon: ({ focused }) => (
              <TabIcon color={focused ? colors.primary : colors.textMuted} focused={focused} name="home" />
            ),
            title: "Home"
          }}
        />
        <Tabs.Screen
          name="history"
          options={{
            tabBarIcon: ({ focused }) => (
              <TabIcon color={focused ? colors.primary : colors.textMuted} focused={focused} name="review" />
            ),
            title: "Review"
          }}
        />
        <Tabs.Screen
          name="add"
          listeners={{ tabPress: (event) => { event.preventDefault(); router.push("/glucose/add"); } }}
          options={{
            tabBarAccessibilityLabel: "Add",
            tabBarIcon: ({ focused }) => (
              <TabIcon color={focused ? colors.primary : colors.textMuted} focused={focused} name="add" />
            ),
            tabBarLabel: "",
            title: "Add"
          }}
        />
        <Tabs.Screen
          name="coach"
          options={{
            tabBarIcon: ({ focused }) => (
              <TabIcon color={focused ? colors.primary : colors.textMuted} focused={focused} name="coach" />
            ),
            tabBarItemStyle: { opacity: 0.48 },
            title: "Coach"
          }}
        />
        <Tabs.Screen
          name="settings"
          options={{
            tabBarIcon: ({ focused }) => (
              <TabIcon color={focused ? colors.primary : colors.textMuted} focused={focused} name="care" />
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
    </ScreenSafeAreaEdgesContext>
  );
}
