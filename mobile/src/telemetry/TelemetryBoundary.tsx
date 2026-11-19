import { Component, type PropsWithChildren } from "react";
import { Pressable, View } from "react-native";
import { t } from "i18next";
import { Text } from "../../components/ui/Text";
import { captureError } from "./start";

export class TelemetryBoundary extends Component<PropsWithChildren, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch(error: Error) { captureError(error); }
  render() {
    if (!this.state.failed) return this.props.children;
    return <View className="flex-1 items-center justify-center gap-lg bg-background p-lg">
      <Text variant="section-title">{t("settings:telemetry.errorTitle")}</Text>
      <Pressable accessibilityRole="button" onPress={() => this.setState({ failed: false })} className="min-h-touch justify-center p-md">
        <Text variant="body">{t("settings:telemetry.retry")}</Text>
      </Pressable>
    </View>;
  }
}
