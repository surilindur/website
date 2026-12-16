import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render } from "vitest-browser-react";

import { ELIXIRCZLogo } from "@/components/logos/elixircz-logo";

const useThemeSpy = vi.hoisted(() => vi.fn());

vi.mock("@/components/theme-provider", () => ({
  useTheme: useThemeSpy,
}));

describe("ElixirCZLogo", () => {
  beforeEach(() => {
    useThemeSpy.mockReset();
  });

  afterEach(() => cleanup());

  it.each([
    ["light", ["#4c4647", "#f47b20"]],
    ["dark", ["#ffffff"]],
  ] as const)("renders with %s theme colours", async (theme, expectedFills) => {
    useThemeSpy.mockReturnValue({ theme });

    const { container } = await render(<ELIXIRCZLogo />);

    const svg = container.querySelector("svg");
    expect(svg).not.toBeNull();
    expect(svg!.getAttribute("viewBox")).toBe("0 0 16.933333 12.7");

    const fills = [
      ...new Set([...container.querySelectorAll("path")].map((path) => path.getAttribute("fill"))),
    ].sort();
    expect(fills).toStrictEqual([...expectedFills].sort());
  });
});
