import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render } from "vitest-browser-react";

import { IDSMLogo } from "@/components/logos/idsm-logo";

describe("IDSMLogo", () => {
  afterEach(() => cleanup());

  it("renders the static SVG logo", async () => {
    const { container } = await render(<IDSMLogo />);

    const svg = container.querySelector("svg");
    expect(svg).not.toBeNull();
    expect(svg!.getAttribute("viewBox")).toBe("0 0 66.329559 9.4337899");
    expect(container.querySelectorAll("path").length).toBeGreaterThan(0);
  });
});
