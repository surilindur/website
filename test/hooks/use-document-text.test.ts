import { afterEach, describe, expect, it, vi } from "vitest";
import { act } from "react";
import { renderHook, cleanup } from "vitest-browser-react";

const fetchSpy = vi.hoisted(() => vi.fn());
vi.stubGlobal("fetch", fetchSpy);

import { useDocumentText } from "@/hooks/use-document-text";

describe("useDocumentText", () => {
  afterEach(() => {
    cleanup();
    fetchSpy.mockReset();
  });

  type DocumentTextHook = {
    documentText?: string;
    documentUrl?: string;
    setDocumentUrl: (url: string) => void;
  };

  function setUrl(hook: Awaited<ReturnType<typeof renderHook>>, url: string): void {
    act(() => (hook.result.current as DocumentTextHook).setDocumentUrl(url));
  }

  it("does not fetch until a document URL is set, then reports busy and the fetched text", async () => {
    const onBusy = vi.fn();
    const onError = vi.fn();
    const responseText = "hello world";

    fetchSpy.mockImplementation(async () => ({
      ok: true,
      statusText: "OK",
      text: async () => responseText,
    }));

    const hook = await renderHook(() => useDocumentText(onBusy, onError));

    expect(hook.result.current.documentText).toBeUndefined();
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(onBusy).not.toHaveBeenCalled();

    setUrl(hook, "https://debug.example.org/response");

    expect(fetchSpy).toHaveBeenCalledTimes(1);
    expect(fetchSpy.mock.calls[0]![0]).toBe("https://debug.example.org/response");
    expect(onBusy.mock.calls.flat()).toContain(true);

    await vi.waitFor(() => {
      if (hook.result.current.documentText !== responseText) throw new Error("text not set yet");
    });
    expect(hook.result.current.documentUrl).toBe("https://debug.example.org/response");
    expect(onBusy.mock.calls.at(-1)!).toEqual([false]);

    // Re-fetching a second document resets the previously displayed text first.
    fetchSpy.mockImplementation(async () => ({
      ok: true,
      statusText: "OK",
      text: async () => "second document",
    }));
    setUrl(hook, "https://debug.example.org/request");

    await vi.waitFor(() => {
      if (hook.result.current.documentText !== "second document")
        throw new Error("not refetched yet");
    });
    expect(fetchSpy).toHaveBeenCalledTimes(2);
  });

  it("reports an error when the response is not ok", async () => {
    const onBusy = vi.fn();
    const onError = vi.fn();

    fetchSpy.mockResolvedValue({
      ok: false,
      statusText: "Not Found",
      text: async () => "",
    });

    const hook = await renderHook(() => useDocumentText(onBusy, onError));
    setUrl(hook, "https://debug.example.org/response");

    await vi.waitFor(() => {
      expect(onError).toHaveBeenCalledWith(
        new Error("Fetching text from https://debug.example.org/response failed: Not Found"),
      );
    });
    expect(onBusy.mock.calls.at(-1)!).toEqual([false]);
  });

  it("reports an error when reading the response body fails", async () => {
    const onBusy = vi.fn();
    const onError = vi.fn();

    fetchSpy.mockResolvedValue({
      ok: true,
      statusText: "OK",
      text: async () => {
        throw new Error("body read failure");
      },
    });

    const hook = await renderHook(() => useDocumentText(onBusy, onError));
    setUrl(hook, "https://debug.example.org/response");

    await vi.waitFor(() => {
      expect(onError).toHaveBeenCalledWith(new Error("body read failure"));
    });
    expect(onBusy.mock.calls.at(-1)!).toEqual([false]);
  });

  it("reports an error when the fetch itself rejects", async () => {
    const onBusy = vi.fn();
    const onError = vi.fn();

    const hook = await renderHook(() => useDocumentText(onBusy, onError));
    fetchSpy.mockRejectedValue(new Error("network failure"));
    // Reject within act so the outer catch runs while the signal is still active.
    setUrl(hook, "https://debug.example.org/response");

    await vi.waitFor(() => {
      expect(onError).toHaveBeenCalledWith(new Error("network failure"));
    });
    expect(onBusy.mock.calls.at(-1)!).toEqual([false]);
  });
});
