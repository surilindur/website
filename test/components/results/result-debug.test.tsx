import * as React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { render, cleanup } from "vitest-browser-react";
import type { QueryDebugNode } from "@/logic/types";

vi.mock("@/components/ui/spinner", () => ({
  Spinner: () => <span data-testid="spinner" />,
}));

// Flatten the collapsible so trigger and content both render inline.
vi.mock("@/components/ui/collapsible", () => ({
  Collapsible: ({ children }: { children?: React.ReactNode }) => (
    <div data-testid="collapsible">{children}</div>
  ),
  CollapsibleTrigger: ({ children }: { children?: React.ReactNode }) => <>{children}</>,
  CollapsibleContent: ({ children }: { children?: React.ReactNode }) => <>{children}</>,
}));

vi.mock("@/components/ui/button", () => ({
  Button: (props: object) => <button {...(props as Record<string, unknown>)} />,
}));

const onErrorSpy = vi.hoisted(() => vi.fn());
const hookState = vi.hoisted(() => ({
  busy: false,
  documentText: undefined as string | undefined,
  documentUrl: undefined as string | undefined,
}));
vi.mock("@/hooks/use-document-text", () => ({
  useDocumentText: (onBusy: (busy: boolean) => void) => {
    React.useEffect(() => {
      onBusy(hookState.busy);
    }, []);
    return {
      documentText: hookState.documentText,
      documentUrl: hookState.documentUrl,
      setDocumentUrl: onErrorSpy,
    };
  },
}));

import { ResultDebug } from "@/components/results/result-debug";

describe("ResultDebug", () => {
  function node(overrides: Partial<QueryDebugNode> & Pick<QueryDebugNode, "id">): QueryDebugNode {
    return {
      endpoint: `https://example.org/sparql/${overrides.id}`,
      duration: 1_500,
      startTime: 0,
      state: "SUCCESS",
      requestDownloadUrl: `https://debug.example.org/call/${overrides.id}/request`,
      responseDownloadUrl: `https://debug.example.org/call/${overrides.id}/response`,
      resultsCount: undefined,
      ...overrides,
    } satisfies QueryDebugNode;
  }

  beforeEach(() => {
    vi.clearAllMocks();
    hookState.busy = false;
    hookState.documentText = undefined;
    hookState.documentUrl = undefined;
  });

  afterEach(() => cleanup());

  it("renders leaf nodes with the success icon, duration and download links", async () => {
    const { container } = await render(
      <ResultDebug result={{ tree: node({ id: 1 }) }} onError={onErrorSpy} />,
    );

    expect(container.textContent).toContain("https://example.org/sparql/1");
    expect(container.textContent).toContain("0 results in 1.50 seconds");
    const request = [...container.querySelectorAll("a")].find((a) => a.textContent === "Request");
    expect(request).not.toBeUndefined();
    const response = [...container.querySelectorAll("a")].find((a) => a.textContent === "Response");
    expect(response).not.toBeUndefined();
    // Clicking Request hands the download URL to useDocumentText.
    request!.click();
    expect(onErrorSpy).toHaveBeenCalledWith("https://debug.example.org/call/1/request");
    response!.click();
    expect(onErrorSpy).toHaveBeenCalledWith("https://debug.example.org/call/1/response");
    // SUCCESS leaf renders the check icon with the confirm class and no spinner.
    expect(container.querySelector(".text-confirm")).not.toBeNull();
    expect(container.querySelector('[data-testid="spinner"]')).toBeNull();
  });

  it("renders cancelled, error and in-progress states for their respective nodes", async () => {
    const { container } = await render(
      <ResultDebug
        onError={onErrorSpy}
        result={{
          tree: node({
            id: 1,
            children: [
              node({ id: 2, state: "CANCELLED" }),
              node({ id: 3, state: "ERROR", resultsCount: 7 }),
              node({ id: 4, state: "IN_PROGRESS", resultsCount: 0 }),
            ],
          }),
        }}
      />,
    );

    expect(container.querySelector(".text-confirm")).not.toBeNull(); // root SUCCESS
    // CANCELLED renders a plain tabler alert icon, ERROR one with the destructive class.
    expect(
      container.querySelector(".tabler-icon-alert-circle:not(.text-destructive)"),
    ).not.toBeNull();
    expect(container.querySelector(".tabler-icon-alert-circle.text-destructive")).not.toBeNull();
    expect(container.querySelector('[data-testid="spinner"]')).not.toBeNull();
    // Children live inside the flattened collapsible and report their result counts.
    const content = container.querySelector('[data-testid="collapsible"]')!;
    expect(content.textContent).toContain("7 results in 1.50 seconds");
    // Root check + chevron icon plus one icon per child node (cancelled, error, spinner span excluded).
    expect(content.querySelectorAll("svg")).toHaveLength(4);
  });

  it("shows a spinner while the document is being fetched", async () => {
    hookState.busy = true;

    const { container } = await render(
      <ResultDebug result={{ tree: node({ id: 1 }) }} onError={onErrorSpy} />,
    );

    await vi.waitFor(() => {
      if (!container.querySelector('[data-testid="spinner"]')) throw new Error("no spinner yet");
    });
    expect(container.querySelector("#debugtext")).toBeNull();
  });

  it("displays the fetched document text with its URL and a copy button", async () => {
    hookState.documentText = "SELECT * WHERE {}";
    hookState.documentUrl = "https://debug.example.org/response";

    const { container } = await render(
      <ResultDebug result={{ tree: node({ id: 1 }) }} onError={onErrorSpy} />,
    );

    const pre = container.querySelector("#debugtext");
    expect(pre).not.toBeNull();
    expect(pre!.textContent).toBe("SELECT * WHERE {}");
    // The label shows the source URL of the fetched document.
    expect(container.textContent).toContain("https://debug.example.org/response");
  });
});
