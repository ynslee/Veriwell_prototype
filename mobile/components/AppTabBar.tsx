import { useContext } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { BottomTabBarHeightCallbackContext, type BottomTabBarProps } from "expo-router/js-tabs";
import { colors, shadows, sizing } from "../constants/tokens";
import { Container } from "./ui/Layout";
import { Text } from "./ui/Text";

/** In-flow navigation: native text wrapping determines height, including at larger text sizes. */
export function AppTabBar({ state, descriptors, navigation }: BottomTabBarProps) {
  const reportHeight = useContext(BottomTabBarHeightCallbackContext);
  return (
    <View className="border-border bg-surface"
      // Preserve the native navigator's single physical-pixel separator.
      style={{ borderTopWidth: StyleSheet.hairlineWidth, boxShadow: shadows.navigation }}
      onLayout={(event) => reportHeight?.(event.nativeEvent.layout.height)}>
      <SafeAreaView edges={["right", "bottom", "left"]}>
        <Container maxWidth="dashboard" className="flex-row items-stretch px-xs">
          {state.routes.map((route, index) => {
            const { options } = descriptors[route.key];
            // Expo Router translates href:null into display:none for hidden routes.
            if (StyleSheet.flatten(options.tabBarItemStyle)?.display === "none") return null;
            const focused = state.index === index;
            const color = focused ? options.tabBarActiveTintColor ?? colors.primary
              : options.tabBarInactiveTintColor ?? colors.textMuted;
            const title = options.title ?? route.name;
            const label = options.tabBarLabel ?? title;
            return (
              <Pressable key={route.key}
                accessibilityRole="tab"
                accessibilityState={{ selected: focused }}
                accessibilityLabel={options.tabBarAccessibilityLabel ?? title}
                testID={options.tabBarButtonTestID}
                className="min-h-touch min-w-0 flex-1 items-center justify-center gap-xs px-xs py-sm"
                style={options.tabBarItemStyle}
                onPress={() => {
                  const event = navigation.emit({ type: "tabPress", target: route.key, canPreventDefault: true });
                  if (!focused && !event.defaultPrevented) navigation.navigate(route.name, route.params);
                }}
                onLongPress={() => navigation.emit({ type: "tabLongPress", target: route.key })}>
                {options.tabBarIcon?.({ focused, color, size: sizing["icon-md"] })}
                {options.tabBarShowLabel !== false && (typeof label === "function"
                  ? label({ focused, color, position: "below-icon", children: title })
                  : label ? <Text variant="caption" weight="extrabold" constrained
                    className="self-stretch text-center" style={{ color }}>{label}</Text> : null)}
              </Pressable>
            );
          })}
        </Container>
      </SafeAreaView>
    </View>
  );
}
