import { useTranslation } from "react-i18next";
import { Tabs } from "expo-router";

import { TabIcon } from "../../components/TabIcon";
import { AppTabBar } from "../../components/AppTabBar";
import { LogActionMenu } from "../../components/LogActionMenu";
import { ScreenSafeAreaEdgesContext } from "../../components/ScreenContainer";
import { colors } from "../../constants/theme";
import { useLogActionMenu } from "../../hooks/useLogActionMenu";

export const unstable_settings = { anchor: "today" };

export default function TabsLayout() {
  const { t } = useTranslation(["navigation"]);
  const logMenu = useLogActionMenu();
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
            title: t("navigation:screens.homeTab")
          }}
        />
        <Tabs.Screen
          name="history"
          options={{
            tabBarIcon: ({ focused }) => (
              <TabIcon color={focused ? colors.primary : colors.textMuted} focused={focused} name="review" />
            ),
            title: t("navigation:screens.reviewTab")
          }}
        />
        <Tabs.Screen
          name="add"
          listeners={{ tabPress: logMenu.onTabPress }}
          options={{
            tabBarAccessibilityLabel: t("navigation:screens.addTab"),
            tabBarIcon: ({ focused }) => (
              <TabIcon color={focused ? colors.primary : colors.textMuted} focused={focused} name="add" />
            ),
            tabBarLabel: "",
            title: t("navigation:screens.addTab")
          }}
        />
        <Tabs.Screen
          name="coach"
          options={{
            tabBarIcon: ({ focused }) => (
              <TabIcon color={focused ? colors.primary : colors.textMuted} focused={focused} name="coach" />
            ),
            tabBarItemStyle: { opacity: 0.48 },
            title: t("navigation:screens.coachTab")
          }}
        />
        <Tabs.Screen
          name="settings"
          options={{
            tabBarIcon: ({ focused }) => (
              <TabIcon color={focused ? colors.primary : colors.textMuted} focused={focused} name="care" />
            ),
            title: t("navigation:screens.careTab")
          }}
        />
        <Tabs.Screen
          name="medications"
          options={{
            tabBarItemStyle: { display: "none" },
            title: t("navigation:screens.medicationsTitle")
          }}
        />
      </Tabs>
      <LogActionMenu
        visible={logMenu.visible}
        onClose={logMenu.onClose}
        onSelect={logMenu.onSelect}
      />
    </ScreenSafeAreaEdgesContext>
  );
}
