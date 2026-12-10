import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { render, cleanup } from "vitest-browser-react";

const resultTableSpy = vi.hoisted(() => vi.fn());
vi.mock("@/components/results/result-table", () => ({
  ResultTable: (p: object) => <div data-testid="table">{resultTableSpy(p)}</div>,
}));

const resultBooleanSpy = vi.hoisted(() => vi.fn());
vi.mock("@/components/results/result-boolean", () => ({
  ResultBoolean: (p: object) => <div data-testid="boolean">{resultBooleanSpy(p)}</div>,
}));

const resultDebugSpy = vi.hoisted(() => vi.fn());
vi.mock("@/components/results/result-debug", () => ({
  ResultDebug: (p: object) => <div data-testid="debug">{resultDebugSpy(p)}</div>,
}));

const resultVoidSpy = vi.hoisted(() => vi.fn());
vi.mock("@/components/results/result-void", () => ({
  ResultVoid: (p: object) => <div data-testid="void">{resultVoidSpy(p)}</div>,
}));

import { ResultView } from "@/components/results/result-view";

describe("ResultView", () => {
  beforeEach(() => vi.clearAllMocks());

  afterEach(() => cleanup());

  it("renders the table for bindings and quads results", async () => {
    await render(
      <ResultView
        result={{ type: "bindings", duration: 0, variables: [], bindings: [] }}
        onError={() => undefined}
        renderer={{} as never}
      />,
    );
    expect(resultTableSpy).toHaveBeenCalledTimes(1);
    vi.clearAllMocks();

    const quad = {}; // term values are irrelevant to the routing.
    await render(
      <ResultView
        result={{ type: "quads", duration: 0, quads: [quad as never] }}
        onError={() => undefined}
        renderer={{} as never}
      />,
    );
    expect(resultTableSpy).toHaveBeenCalledTimes(1);
  });

  it("renders boolean, debug and void results with their dedicated components", async () => {
    await render(
      <ResultView
        onError={() => undefined}
        result={{ type: "boolean", duration: 0, value: true }}
        renderer={{} as never}
      />,
    );
    expect(resultBooleanSpy).toHaveBeenCalledTimes(1);
    vi.clearAllMocks();

    await render(
      <ResultView
        onError={() => undefined}
        result={{ type: "debug", duration: 0, tree: {} as never }}
        renderer={{} as never}
      />,
    );
    expect(resultDebugSpy).toHaveBeenCalledTimes(1);
    vi.clearAllMocks();

    await render(
      <ResultView
        onError={() => undefined}
        result={{ type: "void", duration: 0 }}
        renderer={{} as never}
      />,
    );
    expect(resultVoidSpy).toHaveBeenCalledTimes(1);
  });
});
