import { act, create, type ReactTestRenderer } from "react-test-renderer";
import type { ScrollViewInstance, ViewInstance } from "react-native";

import { useGlucoseValidationScroll } from "./useGlucoseValidationScroll";

describe("glucose validation scrolling", () => {
  it("reveals the first invalid field and advances on repeated Save attempts", () => {
    let scroll!: ReturnType<typeof useGlucoseValidationScroll>;
    let renderer!: ReactTestRenderer;
    let frame: FrameRequestCallback | undefined;
    const raf = jest.spyOn(globalThis, "requestAnimationFrame").mockImplementation((callback) => {
      frame = callback;
      return 1;
    });
    const cancel = jest.spyOn(globalThis, "cancelAnimationFrame").mockImplementation(() => {});
    const scrollTo = jest.fn();
    const content = {} as ViewInstance;
    const value = { measureLayout: jest.fn((_content, success) => success(0, 100)) } as unknown as ViewInstance;
    const date = { measureLayout: jest.fn((_content, success) => success(0, 600)) } as unknown as ViewInstance;
    function Probe() {
      scroll = useGlucoseValidationScroll();
      return null;
    }
    try {
      act(() => { renderer = create(<Probe />); });
      scroll.scrollViewRef.current = { scrollTo } as unknown as ScrollViewInstance;
      scroll.contentRef.current = content;
      scroll.registerField("valueInput")(value);
      scroll.registerField("dateInput")(date);
      act(() => scroll.revealErrors({ dateInput: "Invalid date", valueInput: "Invalid value" }));
      act(() => frame?.(0));
      expect(value.measureLayout).toHaveBeenCalledWith(content, expect.any(Function), expect.any(Function));
      expect(scrollTo).toHaveBeenLastCalledWith({ y: 84, animated: true });
      act(() => scroll.revealErrors({ dateInput: "Invalid date" }));
      act(() => frame?.(0));
      expect(scrollTo).toHaveBeenLastCalledWith({ y: 584, animated: true });
      act(() => scroll.revealErrors({ dateInput: "Invalid date" }));
      act(() => frame?.(0));
      expect(scrollTo).toHaveBeenCalledTimes(3);
      act(() => scroll.revealErrors({}));
      expect(scrollTo).toHaveBeenCalledTimes(3);
    } finally {
      act(() => renderer?.unmount());
      raf.mockRestore();
      cancel.mockRestore();
    }
  });
});
