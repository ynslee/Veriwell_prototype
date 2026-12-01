import { useEffect, useImperativeHandle, useRef, type Ref } from "react";
import { TextInput, type TextInputInstance, type TextInputProps } from "react-native";

const singleLine = (text: string) => !/[\t\r\n]/.test(text);

export function FormTextInput({ ref, multiline, onChangeText, ...props }: TextInputProps & {
  ref?: Ref<TextInputInstance>;
}) {
  const inputRef = useRef<TextInputInstance>(null);
  useImperativeHandle(ref, () => inputRef.current!);

  useEffect(() => {
    const input = inputRef.current;
    if (multiline || typeof HTMLInputElement === "undefined" || !(input instanceof HTMLInputElement)) return;

    // Browsers can drop line breaks from pasted text before firing the change event.
    const rejectMultilinePaste = (event: ClipboardEvent) => {
      if (!singleLine(event.clipboardData?.getData("text/plain") ?? "")) event.preventDefault();
    };
    input.addEventListener("paste", rejectMultilinePaste);
    return () => input.removeEventListener("paste", rejectMultilinePaste);
  }, [multiline]);

  return <TextInput
    {...props}
    ref={inputRef}
    multiline={multiline}
    onChangeText={onChangeText && (multiline ? onChangeText : (text) => {
      if (singleLine(text)) onChangeText(text);
    })}
  />;
}
