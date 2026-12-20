import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render } from "vitest-browser-react";

import { IOCBLogo } from "@/components/logos/iocb-logo";

const useThemeSpy = vi.hoisted(() => vi.fn());

vi.mock("@/components/theme-provider", () => ({
  useTheme: useThemeSpy,
}));

describe("IOCBLogo", () => {
  beforeEach(() => {
    useThemeSpy.mockReset();
  });

  afterEach(() => cleanup());

  it.each([
    ["light", "#00205b"],
    ["dark", "#ffffff"],
  ] as const)("renders every shape with the %s fill", async (theme, expectedFill) => {
    useThemeSpy.mockReturnValue({ theme });

    const { container } = await render(<IOCBLogo />);

    const svg = container.querySelector("svg");
    expect(svg).not.toBeNull();
    expect(svg!.getAttribute("viewBox")).toBe("75.254 116.803 190.312 88.834");

    const shapes = container.querySelectorAll("path, polygon");
    expect(shapes.length).toBe(11);
    for (const shape of shapes) {
      expect(shape.getAttribute("fill")).toBe(expectedFill);
    }
  });
});
