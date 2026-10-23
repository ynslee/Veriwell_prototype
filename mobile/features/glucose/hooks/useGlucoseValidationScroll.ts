import { useEffect, useRef, useState } from "react";
import { Keyboard, type ScrollView, type View } from "react-native";

import type { GlucoseFormErrors } from "../types";

const fieldOrder = ["valueInput", "context", "dateInput", "timeInput"] as const;
type ValidationField = typeof fieldOrder[number];

/** Reveal the first invalid field after Save has rendered its error message. */
export function useGlucoseValidationScroll() {
  const scrollViewRef = useRef<ScrollView>(null);
  const contentRef = useRef<View>(null);
  const fieldRefs = useRef<Partial<Record<ValidationField, View>>>({});
  const [request, setRequest] = useState<{ field: ValidationField } | null>(null);

  useEffect(() => {
    if (!request) return;
    const frame = requestAnimationFrame(() => {
      const field = fieldRefs.current[request.field];
      const content = contentRef.current;
      if (!field || !content) return;
      field.measureLayout(content, (_x, y) => {
        scrollViewRef.current?.scrollTo({ y: Math.max(0, y - 16), animated: true });
      }, () => {});
    });
    return () => cancelAnimationFrame(frame);
  }, [request]);

  return {
    scrollViewRef,
    contentRef,
    registerField: (field: ValidationField) => (node: View | null) => {
      if (node) fieldRefs.current[field] = node;
      else delete fieldRefs.current[field];
    },
    revealErrors: (errors: GlucoseFormErrors) => {
      const field = fieldOrder.find((key) => errors[key]);
      if (field) {
        Keyboard.dismiss();
        setRequest({ field });
      }
    }
  };
}
