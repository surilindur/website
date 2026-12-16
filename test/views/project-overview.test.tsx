import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render } from "vitest-browser-react";

import React from "react";

vi.mock("react-router", async (importOriginal) => {
  const actual = await importOriginal<typeof import("react-router")>();
  return {
    ...actual,
    NavLink: (props: {
      to?: string;
      className?: string;
      rel?: string;
      target?: string;
      children?: React.ReactNode;
    }) => (
      <a href={props.to} rel={props.rel} target={props.target}>
        {props.children}
      </a>
    ),
  };
});

vi.mock("@/components/ui/button", () => ({
  Button: (props: { children?: React.ReactNode; className?: string }) => (
    <button className={props.className}>{props.children}</button>
  ),
}));

vi.mock("@/components/ui/card", () => ({
  Card: ({ children }: { children?: React.ReactNode }) => <div data-card>{children}</div>,
  CardHeader: ({ children }: { children?: React.ReactNode }) => (
    <header data-card-header>{children}</header>
  ),
  CardTitle: ({ children }: { children?: React.ReactNode }) => <h2 data-card-title>{children}</h2>,
  CardDescription: ({ children }: { children?: React.ReactNode }) => (
    <p data-card-description>{children}</p>
  ),
  CardFooter: ({ children }: { children?: React.ReactNode }) => (
    <footer data-card-footer>{children}</footer>
  ),
}));

import { ProjectOverview } from "@/views/project-overview";

describe("ProjectOverview", () => {
  afterEach(() => cleanup());

  it("renders the mission heading and summary text", async () => {
    const { container } = await render(<ProjectOverview />);

    expect(container.querySelector("h1")?.textContent).toBe(
      "Towards interoperability in small molecules",
    );
    expect(container.querySelector("section.mission p")?.textContent).toContain(
      "Integrated Database of Small Molecules (IDSM)",
    );
  });

  it("renders a card per entry with title, description, link target, and action button", async () => {
    const { container } = await render(<ProjectOverview />);

    const cards = [...container.querySelectorAll("[data-card]")];
    expect(cards).toHaveLength(4);
    expect(cards.map((card) => card.querySelector("[data-card-title]")?.textContent)).toEqual([
      "Queryable chemical data",
      "Fingerprint-guided search",
      "Data structure overview",
      "Documentation",
    ]);

    cards.forEach((card) => {
      expect(card.querySelector("[data-card-description]")?.textContent).toBeTruthy();
    });

    const links = [...container.querySelectorAll("a")];
    expect(links.map((link) => link.getAttribute("href"))).toEqual([
      "/sparql",
      "/sachem",
      "/overview",
      import.meta.env.VITE_DOCS_URL,
    ]);
    // Each card's anchor wraps a real button carrying the action text; the
    // buttons are not flattened into the anchors via a render prop.
    expect(links.map((link) => link.textContent)).toEqual([
      "Query with SPARQL",
      "Search compounds",
      "Inspect structure of data",
      "Read the documentation",
    ]);
    expect(links.every((link) => link.querySelector("button") !== null)).toBe(true);
  });
});
