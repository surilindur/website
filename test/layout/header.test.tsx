import React from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render } from "vitest-browser-react";

let currentTheme = "system" as "dark" | "light" | "system";

const setThemeMock = vi.fn((theme: "dark" | "light" | "system") => {
  currentTheme = theme;
});

vi.mock("@/components/theme-provider", () => ({
  useTheme: () => ({ theme: currentTheme, setTheme: setThemeMock }),
}));

vi.mock("@/components/logos/idsm-logo", () => ({ IDSMLogo: () => <svg /> }));

vi.mock("@tabler/icons-react", () => ({
  IconBrandGithubFilled: () => <span className="github-icon" />,
  IconCircleHalf2: () => <span data-icon="half" />,
  IconMoon: () => <span data-icon="moon" />,
  IconSun: () => <span data-icon="sun" />,
}));

vi.mock("react-router", async (importOriginal) => {
  const actual = await importOriginal<typeof import("react-router")>();
  return {
    ...actual,
    NavLink: (props: {
      to?: string;
      children?: React.ReactNode;
      target?: string;
      rel?: string;
    }) => (
      <a href={props.to} target={props.target} rel={props.rel}>
        {props.children}
      </a>
    ),
  };
});

vi.mock("@/components/ui/button", () => ({
  Button: (props: { children?: React.ReactNode; className?: string; onClick?: () => void }) => (
    <button className={props.className} onClick={props.onClick}>
      {props.children}
    </button>
  ),
}));

vi.mock("@/components/ui/navigation-menu", () => ({
  NavigationMenu: ({ children }: { children?: React.ReactNode }) => (
    <nav data-navmenu>{children}</nav>
  ),
  NavigationMenuContent: ({ children }: { children?: React.ReactNode }) => (
    <div data-menu-content>{children}</div>
  ),
  NavigationMenuItem: ({ children }: { children?: React.ReactNode }) => <li>{children}</li>,
  NavigationMenuLink: ({ children }: { children?: React.ReactNode }) => (
    <span data-menu-link>{children}</span>
  ),
  NavigationMenuList: ({ children }: { children?: React.ReactNode }) => <ul>{children}</ul>,
  NavigationMenuTrigger: ({ children }: { children?: React.ReactNode }) => (
    <button data-menu-trigger>{children}</button>
  ),
}));

import { Header } from "@/layout/header";

describe("Header", () => {
  afterEach(() => {
    cleanup();
    setThemeMock.mockClear();
    currentTheme = "system";
  });

  it("renders the logo and navigation links", async () => {
    const { container } = await render(<Header />);

    expect(container.querySelector(".github-icon")?.parentElement?.getAttribute("href")).toBe(
      import.meta.env.VITE_GITHUB_URL,
    );

    // Logo link, mobile menu links, and desktop nav links are plain anchors. The first
    // anchor is the skip link targeting the main landmark.
    const triggerTexts = [...container.querySelectorAll("a")].map((a) => a.textContent);
    expect(container.querySelector('header > a[href="#main"]')?.textContent).toBe(
      "Skip to content",
    );
    expect(triggerTexts).toEqual([
      "Skip to content",
      "",
      "Overview",
      "Query",
      "Search",
      "Properties",
      "Docs",
      "Overview",
      "Query",
      "Search",
      "Properties",
      "Docs",
      "",
    ]);

    // The nav link buttons are not flattened: each desktop nav anchor wraps a real button.
    expect(container.querySelectorAll("nav > a > button")).toHaveLength(5);
    // The theme toggle stays a direct child button, outside the nav anchors.
    expect(container.querySelectorAll("header > button")).toHaveLength(1);

    const docsLink = container.querySelector(`a[href="${import.meta.env.VITE_DOCS_URL}"]`);
    expect(docsLink?.getAttribute("target")).toBe("_blank");
    // "external" marks the link as off-site; "_blank" isolates the opened page.
    expect(docsLink?.getAttribute("rel")).toBe("external");

    const github = container.querySelector(".github-icon")?.parentElement;
    expect(github?.getAttribute("target")).toBe("_blank");
    expect(github?.getAttribute("rel")).toBe("external");
    expect(github?.getAttribute("aria-label")).toBe("GitHub repository (opens in a new tab)");
  });

  it.each<[typeof currentTheme, string]>([
    ["system", "half"],
    ["dark", "moon"],
    ["light", "sun"],
  ])("shows the %s theme icon and toggles to the next theme when clicked", async (theme, icon) => {
    currentTheme = theme;
    const { container } = await render(<Header />);

    expect(container.querySelector(`[data-icon="${icon}"]`)).not.toBeNull();

    const themeToggle = container.querySelector<HTMLButtonElement>("header > button:last-of-type");
    await themeToggle?.click();

    expect(setThemeMock).toHaveBeenCalledWith(
      theme === "dark" ? "light" : theme === "light" ? "system" : "dark",
    );
  });
});
