import React from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render } from "vitest-browser-react";

vi.mock("@/components/logos/iocb-logo", () => ({ IOCBLogo: () => <svg /> }));
vi.mock("@/components/logos/tacr-logo", () => ({ TACRLogo: () => <svg /> }));
vi.mock("@/components/logos/elixircz-logo", () => ({ ELIXIRCZLogo: () => <svg /> }));

vi.mock("@/components/ui/button", () => ({
  Button: (props: { children?: React.ReactNode; className?: string }) => (
    <button className={props.className}>{props.children}</button>
  ),
}));

import { Footer } from "@/layout/footer";

describe("Footer", () => {
  afterEach(() => cleanup());

  it("renders the links with their titles, targets, and rel attributes", async () => {
    const { container } = await render(<Footer />);

    // Exclude the three logo anchors, which wrap SVGs instead of buttons.
    const anchors = [...container.querySelectorAll("a[target='_blank']")].filter(
      (a) => !a.querySelector("svg"),
    );

    expect(anchors).toHaveLength(6);
    expect(anchors.map((a) => a.textContent)).toEqual([
      "IOCB Prague",
      "IOCB Bioinformatics",
      "ELIXIR Czech Republic",
      "e-INFRA CZ",
      "Data privacy",
      "Contact information",
    ]);
    // Each link is a plain anchor wrapping a real button; the buttons are not
    // flattened into the anchors via a render prop.
    for (const anchor of anchors) {
      expect(anchor.getAttribute("href")?.startsWith("http")).toBe(true);
      // "external" marks the link as off-site; "_blank" isolates the opened page.
      expect(anchor.getAttribute("rel")).toBe("external");
      expect(anchor.querySelector("a")).toBe(null);
      expect(anchor.querySelector("button")).not.toBeNull();
    }

    // Logo-only anchors announce their destination through an accessible name.
    const logoAnchors = [...container.querySelectorAll("a[target='_blank']")].filter((a) =>
      a.querySelector("svg"),
    );
    expect(logoAnchors.map((a) => a.getAttribute("aria-label"))).toEqual([
      "IOCB Prague (opens in a new tab)",
      "TAČR (opens in a new tab)",
      "ELIXIR Czech Republic (opens in a new tab)",
    ]);
  });

  it("renders the logos and copyright with the current year", async () => {
    const { container } = await render(<Footer />);

    expect(container.querySelectorAll("svg")).toHaveLength(3);
    expect(container.querySelector("p")?.textContent).toBe(
      `© 2018 - ${new Date().getFullYear()} IOCB Prague`,
    );
  });
});
