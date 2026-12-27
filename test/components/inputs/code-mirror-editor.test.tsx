import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { render, cleanup } from "vitest-browser-react";
import type React from "react";
import { CodeMirrorEditor } from "@/components/inputs/code-mirror-editor";

const setContainer = vi.hoisted(() => vi.fn());
const useCodeMirrorSpy = vi.hoisted(() => vi.fn((_props: unknown) => ({ setContainer })));

vi.mock("@uiw/react-codemirror", () => ({ useCodeMirror: useCodeMirrorSpy }));

describe("CodeMirrorEditor", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => cleanup());

  it("calls useCodeMirror with the sparql extension and binds the container", async () => {
    const props: React.ComponentProps<typeof CodeMirrorEditor> = {
      value: "SELECT * WHERE {?s ?p ?o}",
      onChange: () => {},
    };

    const { container } = await render(<CodeMirrorEditor {...props} />);

    expect(setContainer).toHaveBeenCalled();
    const callArgs = useCodeMirrorSpy.mock.calls[0][0] as {
      value?: string;
      container?: HTMLDivElement | null;
      extensions: unknown[];
    };
    expect(callArgs.value).toBe(props.value);
    expect(callArgs.container ?? null).toBe(null);
    expect(callArgs.extensions).toEqual([expect.arrayContaining([expect.anything()])]);

    const div = container.querySelector(".code-mirror-editor") as HTMLDivElement;
    expect(setContainer).toHaveBeenCalledWith(div);

    // Without a name the mount point is not a labelled group.
    expect(div.getAttribute("role")).toBeNull();
    expect(div.getAttribute("aria-label")).toBeNull();
  });

  it("labels the mount point when an aria-label is given", async () => {
    const props: React.ComponentProps<typeof CodeMirrorEditor> = {
      value: "",
      onChange: () => {},
      "aria-label": "SPARQL query",
    };

    const { container } = await render(<CodeMirrorEditor {...props} />);

    // The container stands in for the contenteditable region as a labelled group.
    const div = container.querySelector(".code-mirror-editor") as HTMLDivElement;
    expect(div.getAttribute("role")).toBe("group");
    expect(div.getAttribute("aria-label")).toBe("SPARQL query");
  });

  it("includes custom extensions alongside the sparql extension", async () => {
    const customExtension = vi.fn();
    await render(
      <CodeMirrorEditor value="" extensions={[customExtension] as never} onChange={() => {}} />,
    );

    const callArgs = useCodeMirrorSpy.mock.calls[0][0] as { extensions: unknown[] };
    expect(callArgs.extensions).toHaveLength(2);
    expect(callArgs.extensions[0]).toBe(customExtension);
  });
});
