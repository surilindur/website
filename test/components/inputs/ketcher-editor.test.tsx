import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { render, cleanup } from "vitest-browser-react";

type ChangeCallback = (event: { operations: { type: string }[] }) => void;
type EditorProps = { onInit: (ketcher: unknown) => void; errorHandler: (message: string) => void };

const editorSpy = vi.hoisted(() => vi.fn());
vi.mock("ketcher-standalone", () => ({
  StandaloneStructServiceProvider: class {},
}));

vi.mock("ketcher-react", () => ({
  Editor: (props: Record<string, unknown>) => {
    // Record the handlers KetcherEditor passes to the real Editor.
    editorSpy(props as unknown as EditorProps);
    return <div data-testid="ketcher-editor" />;
  },
}));

vi.mock("ketcher-react/dist/index.css", () => ({}));

import { KetcherEditor } from "@/components/inputs/ketcher-editor";

describe("KetcherEditor", () => {
  const MOLFILE = "molfile\n\n          CDMO\nM  END\n";
  // A header-only molfile of the shape Ketcher emits for an empty canvas; the component maps it to undefined.
  const EMPTY_MOLFILE = "   Ketcher 1208 0930V2000\n\n  10V2000\nM  END\n";

  function fakeKetcher() {
    const callbacks: ChangeCallback[] = [];
    return {
      ketcher: {
        setMolecule: vi.fn(() => Promise.resolve()),
        getMolfile: vi.fn<(format: string) => Promise<string>>(() => Promise.resolve(MOLFILE)),
        changeEvent: {
          add: (callback: ChangeCallback) => callbacks.push(callback),
          remove: (callback: ChangeCallback) => {
            const index = callbacks.indexOf(callback);
            if (index !== -1) callbacks.splice(index, 1);
          },
        },
      },
      emit: (types: string[]) =>
        callbacks.forEach((cb) => cb({ operations: types.map((type) => ({ type })) })),
    };
  }

  function lastEditorProps(): EditorProps {
    const props = editorSpy.mock.calls.at(-1)?.[0];
    if (!props) throw new Error("Ketcher Editor was not rendered");
    return props;
  }

  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => cleanup());

  it("renders an enabled editor container when not disabled", async () => {
    await render(
      <KetcherEditor disabled={false} molfile={undefined} onError={() => {}} onChange={() => {}} />,
    );
    expect(document.querySelector(".ketcher-container")!.getAttribute("aria-disabled")).toBe(
      "false",
    );
  });

  it("renders a disabled editor container when disabled", async () => {
    await render(
      <KetcherEditor disabled molfile={undefined} onError={() => {}} onChange={() => {}} />,
    );
    expect(document.querySelector(".ketcher-container")!.getAttribute("aria-disabled")).toBe(
      "true",
    );
  });

  it("loads the molecule into a fresh ketcher instance on init", async () => {
    const onError = vi.fn();
    await render(
      <KetcherEditor disabled={false} molfile={MOLFILE} onError={onError} onChange={() => {}} />,
    );

    const fake = fakeKetcher();
    lastEditorProps().onInit(fake.ketcher);
    await vi.waitFor(() => expect(fake.ketcher.setMolecule).toHaveBeenCalledWith(MOLFILE));
    expect(onError).not.toHaveBeenCalled();
  });

  it("reports an init error when loading the molecule fails", async () => {
    const onError = vi.fn();
    await render(
      <KetcherEditor disabled={false} molfile={MOLFILE} onError={onError} onChange={() => {}} />,
    );

    const fake = fakeKetcher();
    fake.ketcher.setMolecule.mockReturnValueOnce(Promise.reject(new Error("bad molfile")));
    lastEditorProps().onInit(fake.ketcher);

    await vi.waitFor(() =>
      expect(onError).toHaveBeenCalledWith(expect.objectContaining({ message: "bad molfile" })),
    );
  });

  it("propagates drawing changes as the new molfile", async () => {
    const onChange = vi.fn();
    await render(
      <KetcherEditor disabled={false} molfile={undefined} onError={() => {}} onChange={onChange} />,
    );

    const fake = fakeKetcher();
    lastEditorProps().onInit(fake.ketcher);
    fake.emit(["Add atoms"]);

    expect(fake.ketcher.getMolfile).toHaveBeenCalledWith("v2000");
    await vi.waitFor(() => expect(onChange).toHaveBeenCalledWith(MOLFILE));
  });

  it("ignores canvas-load-only change events", async () => {
    const onChange = vi.fn();
    await render(
      <KetcherEditor disabled={false} molfile={undefined} onError={() => {}} onChange={onChange} />,
    );

    const fake = fakeKetcher();
    lastEditorProps().onInit(fake.ketcher);
    fake.emit(["Load canvas"]);
    await Promise.resolve();

    expect(fake.ketcher.getMolfile).not.toHaveBeenCalled();
    expect(onChange).not.toHaveBeenCalled();
  });

  it("reports an empty canvas as undefined", async () => {
    const onChange = vi.fn();
    await render(
      <KetcherEditor disabled={false} molfile={undefined} onError={() => {}} onChange={onChange} />,
    );

    const fake = fakeKetcher();
    fake.ketcher.getMolfile.mockReturnValueOnce(Promise.resolve(EMPTY_MOLFILE));
    lastEditorProps().onInit(fake.ketcher);
    fake.emit(["Delete atoms"]);

    await vi.waitFor(() => expect(onChange).toHaveBeenCalledWith(undefined));
  });

  it("reports an error when fetching the molfile fails", async () => {
    const onError = vi.fn();
    await render(
      <KetcherEditor disabled={false} molfile={undefined} onError={onError} onChange={() => {}} />,
    );

    const fake = fakeKetcher();
    fake.ketcher.getMolfile.mockReturnValueOnce(Promise.reject(new Error("cannot serialize")));
    lastEditorProps().onInit(fake.ketcher);
    fake.emit(["Add atoms"]);

    await vi.waitFor(() =>
      expect(onError).toHaveBeenCalledWith(
        expect.objectContaining({ message: "cannot serialize" }),
      ),
    );
  });

  it("removes the change listener on unmount", async () => {
    const onChange = vi.fn();
    await render(
      <KetcherEditor disabled={false} molfile={undefined} onError={() => {}} onChange={onChange} />,
    );

    const fake = fakeKetcher();
    lastEditorProps().onInit(fake.ketcher);
    await cleanup();

    // The subscription no longer references the handler, so events become no-ops.
    fake.emit(["Add atoms"]);
    expect(onChange).not.toHaveBeenCalled();
  });

  it("reports ketcher errors through the error handler", async () => {
    const onError = vi.fn();
    await render(
      <KetcherEditor disabled={false} molfile={undefined} onError={onError} onChange={() => {}} />,
    );

    lastEditorProps().errorHandler("something broke");

    expect(onError).toHaveBeenCalledWith(new Error("something broke"));
  });
});
