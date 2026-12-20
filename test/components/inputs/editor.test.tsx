import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { render, cleanup } from "vitest-browser-react";
import { QueryEditor as Editor } from "@/components/inputs/query-editor";

const useThemeSpy = vi.hoisted(() => vi.fn());
vi.mock("@/components/theme-provider", () => ({
  useTheme: useThemeSpy,
}));

const codeMirrorEditorSpy = vi.hoisted(() => vi.fn());
vi.mock("@/components/inputs/code-mirror-editor", () => ({
  CodeMirrorEditor: (props: Record<string, unknown>) => codeMirrorEditorSpy(props),
}));

describe("Editor", () => {
  beforeEach(() => {
    useThemeSpy.mockReset();
    codeMirrorEditorSpy.mockReset();
  });

  afterEach(() => cleanup());

  it("passes the value and a theme to the mirror when not disabled", async () => {
    useThemeSpy.mockReturnValue({ theme: "dark" });

    await render(<Editor disabled={false} value="SELECT * WHERE {?s ?p ?o}" onChange={() => {}} />);

    const props = codeMirrorEditorSpy.mock.calls[0][0] as {
      readOnly: boolean;
      value: string | undefined;
      theme: unknown;
    };
    expect(props.readOnly).toBe(false);
    expect(props.value).toBe("SELECT * WHERE {?s ?p ?o}");
    expect(props.theme).toBeDefined();
  });

  it("uses the light theme and a disabled mirror", async () => {
    useThemeSpy.mockReturnValue({ theme: "light" });

    await render(<Editor disabled value={undefined} onChange={() => {}} />);

    const props = codeMirrorEditorSpy.mock.calls.at(-1)![0] as {
      readOnly: boolean;
      value: string | undefined;
    };
    expect(props.readOnly).toBe(true);
    expect(props.value).toBe(undefined);
  });

  it("passes the value through and converts empty values to undefined", async () => {
    useThemeSpy.mockReturnValue({ theme: "light" });

    const onChange = vi.fn();
    await render(<Editor disabled={false} value="SELECT *" onChange={onChange} />);
    const changeHandler = codeMirrorEditorSpy.mock.calls.at(-1)![0].onChange as (
      value: string,
    ) => void;

    changeHandler("SELECT *");
    expect(onChange).toHaveBeenCalledWith("SELECT *");

    changeHandler("");
    expect(onChange).toHaveBeenLastCalledWith(undefined);
  });
});
