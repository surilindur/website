import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { render, cleanup } from "vitest-browser-react";

const collectSpy = vi.hoisted(() => vi.fn());
vi.mock("@/logic/inspector", () => ({
  collectSuperAndSubClasses: (...args: unknown[]) => collectSpy(...args),
}));

const renderHierarchySpy = vi.hoisted(() => vi.fn());
vi.mock("@/logic/hierarchy", () => ({
  renderHierarchy: (...args: unknown[]) => renderHierarchySpy(...args),
}));

const abortableEffectMock = vi.hoisted(() => vi.fn());
vi.mock("@/hooks/use-abortable-effect", () => ({
  useAbortableEffect: (effect: (signal: AbortSignal) => void, deps: readonly unknown[]) => {
    abortableEffectMock(effect, deps);
  },
}));

import { ResultClasses } from "@/components/results/result-classes";

describe("ResultClasses", () => {
  // Runs the effect captured by the mocked hook with a fresh AbortController.
  // Returns both the signal and its controller so tests can abort the request.
  function runEffect(): { signal: AbortSignal; controller: AbortController } {
    const controller = new AbortController();
    abortableEffectMock.mock.calls.at(-1)![0](controller.signal);
    return { signal: controller.signal, controller };
  }

  const flushPromises = () => new Promise((resolve) => setTimeout(resolve, 0));

  const onError = vi.fn();

  beforeEach(() => {
    collectSpy.mockReset();
    renderHierarchySpy.mockReset();
    abortableEffectMock.mockReset();
    onError.mockReset();
  });

  afterEach(() => cleanup());

  it("runs the effect with endpoint and term as dependencies", async () => {
    await render(
      <ResultClasses endpoint="https://example.org/sparql" term="https://x/1" onError={onError} />,
    );

    expect(abortableEffectMock).toHaveBeenCalledTimes(1);
    const [, deps] = abortableEffectMock.mock.calls[0]!;
    expect(deps).toEqual(["https://example.org/sparql", "https://x/1"]);
  });

  it("collects super and sub classes for the given endpoint and term", async () => {
    collectSpy.mockResolvedValue({ parents: [], children: [] });
    await render(
      <ResultClasses endpoint="https://example.org/sparql" term="https://x/1" onError={onError} />,
    );

    const { signal } = runEffect();
    expect(collectSpy).toHaveBeenCalledWith("https://example.org/sparql", "https://x/1", signal);
    expect(signal.aborted).toBe(false);
  });

  it("renders the hierarchy svg when data is available and not aborted", async () => {
    const parents = [{ id: "p" }] as never;
    const children = [{ id: "c" }] as never;
    collectSpy.mockResolvedValue({ parents, children });

    // The mocked renderHierarchy returns a fresh svg element.
    const mockSvg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    renderHierarchySpy.mockReturnValue(mockSvg);

    const view = await render(<ResultClasses endpoint="e" term="t" onError={onError} />);
    runEffect();

    await flushPromises();
    expect(renderHierarchySpy).toHaveBeenCalledWith({ parents, children }, expect.any(Number));
    expect(view.container.querySelectorAll("svg")).toHaveLength(1);

    // Re-running the effect removes the previous visualisation before adding a new one.
    runEffect();
    await flushPromises();
    expect(renderHierarchySpy).toHaveBeenCalledTimes(2);
    expect(view.container.querySelectorAll("svg")).toHaveLength(1);
  });

  it("does not render the hierarchy when aborted before data arrives", async () => {
    // Never-resolving promise keeps the request pending while we abort.
    collectSpy.mockReturnValue(new Promise(() => {}));

    const view = await render(<ResultClasses endpoint="e" term="t" onError={onError} />);
    runEffect().controller.abort();
    await flushPromises();

    expect(renderHierarchySpy).not.toHaveBeenCalled();
    expect(view.container.querySelector("svg")).toBeNull();
  });

  it("skips rendering when unmounted before data arrives", async () => {
    // Resolve only after we unmount, so the ref is detached by then.
    let resolveCollect: (value: { parents: never[]; children: never[] }) => void = () => {};
    collectSpy.mockReturnValue(
      new Promise((resolve) => {
        resolveCollect = resolve;
      }),
    );

    const view = await render(<ResultClasses endpoint="e" term="t" onError={onError} />);
    runEffect();
    view.unmount(); // detaches the overview container ref

    resolveCollect({ parents: [], children: [] });
    await flushPromises();
    expect(renderHierarchySpy).not.toHaveBeenCalled();
  });

  it("reports an error when collection fails", async () => {
    const error = new Error("collection failed");
    collectSpy.mockRejectedValue(error);

    await render(<ResultClasses endpoint="e" term="t" onError={onError} />);
    runEffect();

    await vi.waitFor(() => expect(onError).toHaveBeenCalledWith(error));
  });

  it("does not report an error when the request is aborted before failure", async () => {
    const lateRejection = new Error("late failure");
    let rejectCollect: ((error: Error) => void) | undefined;
    collectSpy.mockReturnValue(
      new Promise((_resolve, reject) => {
        rejectCollect = reject;
      }),
    );

    await render(<ResultClasses endpoint="e" term="t" onError={onError} />);
    runEffect().controller.abort();

    // Reject only after the abort, then let the .catch handler run to completion so
    // no rejection escapes as an unhandled error. flushPromises yields twice: once
    // for the rejection itself and once for the promise chain's catch callback.
    rejectCollect!(lateRejection);
    await flushPromises();
    await flushPromises();
    expect(onError).not.toHaveBeenCalled();
  });
});
