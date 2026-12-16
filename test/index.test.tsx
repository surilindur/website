import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render } from "vitest-browser-react";

const spies = vi.hoisted(() => ({ createRoot: vi.fn() }));

vi.mock("react-dom/client", () => ({
  createRoot: (...args: unknown[]) => spies.createRoot(...args),
}));

vi.mock("@/assets/base.css", () => ({}));
vi.mock("@/assets/custom.css", () => ({}));
vi.mock("@/assets/main.css", () => ({}));

vi.mock("@/components/theme-provider", () => ({
  ThemeProvider: ({ children }: { children?: React.ReactNode }) => (
    <div data-testid="theme-provider">{children}</div>
  ),
}));

vi.mock("react-router", () => ({
  BrowserRouter: ({ children }: { children?: React.ReactNode }) => (
    <nav data-testid="browser-router">{children}</nav>
  ),
}));

vi.mock("@/layout/header", () => ({ Header: () => <header /> }));
vi.mock("@/layout/main", () => ({ Main: () => <main /> }));
vi.mock("@/layout/footer", () => ({ Footer: () => <footer /> }));

describe("index", () => {
  afterEach(() => {
    cleanup();
    spies.createRoot.mockReset();
  });

  it("mounts the app into document.body", async () => {
    const root = { render: vi.fn() };
    spies.createRoot.mockReturnValue(root);

    await import("@/index");

    expect(spies.createRoot).toHaveBeenCalledExactlyOnceWith(document.body);
    expect(root.render).toHaveBeenCalledOnce();

    const { container } = await render(root.render.mock.calls[0][0]);

    const themeProvider = container.querySelector("[data-testid='theme-provider']");
    const browserRouter = container.querySelector("[data-testid='browser-router']");

    expect(themeProvider).toBeInTheDocument();
    expect(browserRouter?.parentElement).toBe(themeProvider);
    expect([...container.querySelectorAll("header, main, footer")].map((el) => el.tagName)).toEqual(
      ["HEADER", "MAIN", "FOOTER"],
    );
  });
});
