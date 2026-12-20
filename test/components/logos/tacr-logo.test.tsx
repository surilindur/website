import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render } from "vitest-browser-react";

import { TACRLogo } from "@/components/logos/tacr-logo";

const useThemeSpy = vi.hoisted(() => vi.fn());

vi.mock("@/components/theme-provider", () => ({
  useTheme: useThemeSpy,
}));

describe("TACRLogo", () => {
  beforeEach(() => {
    useThemeSpy.mockReset();
  });

  afterEach(() => cleanup());

  it.each([
    ["light", "#f03741"],
    ["dark", "#ffffff"],
  ] as const)("renders with the %s fill", async (theme, expectedFill) => {
    useThemeSpy.mockReturnValue({ theme });

    const { container } = await render(<TACRLogo />);

    const svg = container.querySelector("svg");
    expect(svg).not.toBeNull();
    expect(svg!.getAttribute("viewBox")).toBe("0 0 76904 76904");
    expect(container.querySelector("path")!.getAttribute("fill")).toBe(expectedFill);
  });
});
