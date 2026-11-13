import { useEffect, useRef, useState } from "react";
import { Platform, type TextInputInstance } from "react-native";
import { useNavigation } from "expo-router";
import type { NativeStackNavigationProp } from "expo-router/native-stack";

export function useGlucoseReadingFocus(onBlur: () => void, enabled = true) {
  const [isEditing, setIsEditing] = useState(false);
  const inputRef = useRef<TextInputInstance>(null);
  const navigation = useNavigation<NativeStackNavigationProp<Record<string, object | undefined>>>();

  useEffect(() => {
    if (!enabled || Platform.OS === "web") return;

    const focusReading = () => {
      if (navigation.isFocused()) inputRef.current?.focus();
    };
    // Native screens can finish mounting before their opening transition ends.
    const unsubscribe = navigation.addListener("transitionEnd", ({ data }) => {
      if (!data.closing) focusReading();
    });
    // Also covers screens opened without an animated transition.
    const frame = requestAnimationFrame(focusReading);
    return () => {
      cancelAnimationFrame(frame);
      unsubscribe();
    };
  }, [navigation, enabled]);

  return {
    inputRef,
    isEditing,
    onFocus: () => setIsEditing(true),
    onBlur: () => {
      setIsEditing(false);
      onBlur();
    }
  };
}
