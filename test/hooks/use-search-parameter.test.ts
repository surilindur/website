import { afterEach, describe, expect, it } from "vitest";
import { renderHook } from "vitest-browser-react";
import { useSearchParameter, useSearchParameterArray } from "@/hooks/use-search-parameter";

describe("search parameter hooks", () => {
  afterEach(() => {
    setQueryString("");
  });

  function setQueryString(query: string) {
    window.history.replaceState(null, "", `${window.location.pathname}${query}`);
  }

  describe("useSearchParameter", () => {
    it("initializes from the URL when the parameter is present", async () => {
      setQueryString("?p=42");

      const hook = await renderHook(() => useSearchParameter("p", "fallback"));

      expect(hook.result.current[0]).toBe("42");
    });

    it("falls back to the fallback value when the parameter is absent", async () => {
      setQueryString("");

      const hook = await renderHook(() => useSearchParameter("p", "fallback"));

      expect(hook.result.current[0]).toBe("fallback");
    });

    it("initializes to undefined when the parameter and fallback are absent", async () => {
      setQueryString("");

      const hook = await renderHook(() => useSearchParameter<string>("p"));

      expect(hook.result.current[0]).toBeUndefined();
    });

    it("prefers the URL value over the fallback value", async () => {
      setQueryString("?p=42");

      const hook = await renderHook(() => useSearchParameter("p", "fallback"));

      expect(hook.result.current[0]).toBe("42");
    });

    it("writes a new value to the URL", async () => {
      setQueryString("");

      const hook = await renderHook(() => useSearchParameter("p", undefined));

      await hook.act(() => hook.result.current[1]("hello"));

      expect(hook.result.current[0]).toBe("hello");
      expect(new URLSearchParams(window.location.search).get("p")).toBe("hello");
    });

    it("removes the parameter from the URL when set to undefined", async () => {
      setQueryString("?p=42");

      const hook = await renderHook(() => useSearchParameter("p", undefined));

      await hook.act(() => hook.result.current[1](undefined));

      expect(hook.result.current[0]).toBeUndefined();
      expect(new URLSearchParams(window.location.search).has("p")).toBe(false);
    });

    it("does not write an empty string to the URL", async () => {
      setQueryString("");

      const hook = await renderHook(() => useSearchParameter<string>("p", "fallback"));

      await hook.act(() => hook.result.current[1](""));

      expect(hook.result.current[0]).toBe("");
      expect(new URLSearchParams(window.location.search).has("p")).toBe(false);
    });

    it("does not rewrite the URL when set to the same value again", async () => {
      setQueryString("?p=42");

      const hook = await renderHook(() => useSearchParameter("p", undefined));

      await hook.act(() => hook.result.current[1]("42"));

      expect(hook.result.current[0]).toBe("42");
      expect(new URLSearchParams(window.location.search).get("p")).toBe("42");
    });
  });

  describe("useSearchParameterArray", () => {
    it("initializes from the repeated URL parameters", async () => {
      setQueryString("?a=1&a=2");

      const hook = await renderHook(() => useSearchParameterArray("a", []));

      expect(hook.result.current[0]).toEqual(["1", "2"]);
    });

    it("falls back to the fallback value when the parameters are absent", async () => {
      setQueryString("");

      const hook = await renderHook(() => useSearchParameterArray("a", ["x"]));

      expect(hook.result.current[0]).toEqual(["x"]);
    });

    it("initializes to an empty array when no fallback is provided", async () => {
      setQueryString("");

      const hook = await renderHook(() => useSearchParameterArray<string>("a"));

      expect(hook.result.current[0]).toEqual([]);
    });

    it("writes new values to the URL", async () => {
      setQueryString("");

      const hook = await renderHook(() => useSearchParameterArray<string>("a", []));

      await hook.act(() => hook.result.current[1](["1", "2"]));

      expect(hook.result.current[0]).toEqual(["1", "2"]);
      expect(new URLSearchParams(window.location.search).getAll("a")).toEqual(["1", "2"]);
    });

    it("does not rewrite the URL for an equal set in a different order", async () => {
      setQueryString("");

      const hook = await renderHook(() => useSearchParameterArray<string>("a", []));

      await hook.act(() => hook.result.current[1](["1", "2"]));
      await hook.act(() => hook.result.current[1](["2", "1"]));

      expect(hook.result.current[0]).toEqual(["2", "1"]);
      expect(new URLSearchParams(window.location.search).getAll("a")).toEqual(["1", "2"]);
    });

    it("removes the parameters from the URL when cleared", async () => {
      setQueryString("?a=1&a=2");

      const hook = await renderHook(() => useSearchParameterArray<string>("a", []));

      await hook.act(() => hook.result.current[1]([]));

      expect(hook.result.current[0]).toEqual([]);
      expect(new URLSearchParams(window.location.search).getAll("a")).toEqual([]);
    });
  });
});
