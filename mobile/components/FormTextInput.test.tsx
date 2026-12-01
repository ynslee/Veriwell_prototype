import { act, create, type ReactTestRenderer } from "react-test-renderer";
import { TextInput } from "react-native";
import { FormTextInput } from "./FormTextInput";

let renderer: ReactTestRenderer;
afterEach(() => act(() => renderer?.unmount()));

it("rejects single-line edits containing tabs or line breaks and preserves punctuation", () => {
  const onChangeText = jest.fn();
  act(() => { renderer = create(<FormTextInput value="" onChangeText={onChangeText} />); });
  const change = renderer.root.findByType(TextInput).props.onChangeText;

  for (const text of ["one\ttwo", "one\rtwo", "one\ntwo", "one\r\ntwo"]) change(text);
  expect(onChangeText).not.toHaveBeenCalled();

  const text = `Grandma's "special" /t \\r soup`;
  change(text);
  expect(onChangeText).toHaveBeenCalledWith(text);
});

it("preserves line breaks in multiline notes", () => {
  const onChangeText = jest.fn();
  act(() => { renderer = create(<FormTextInput multiline value="" onChangeText={onChangeText} />); });
  const text = "Before lunch\r\nAfter lunch";
  renderer.root.findByType(TextInput).props.onChangeText(text);
  expect(onChangeText).toHaveBeenCalledWith(text);
});
