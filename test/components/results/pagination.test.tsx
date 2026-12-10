import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { render, cleanup } from "vitest-browser-react";

import { Pagination } from "@/components/results/pagination";

describe("Pagination", () => {
  const setPage = vi.fn();

  beforeEach(() => setPage.mockReset());
  afterEach(() => cleanup());

  it("shows the row range message and navigates between pages", async () => {
    await render(<Pagination page={2} pageSize={4} resultCount={10} setPage={setPage} />);

    expect(document.body.textContent).toContain("Showing rows [ 9 .. 12 ]");

    const buttons = document.querySelectorAll("button");
    expect(buttons[0]!.hasAttribute("disabled")).toBe(false);
    expect(buttons[1]!.hasAttribute("disabled")).toBe(false);

    buttons[0]!.click();
    buttons[1]!.click();
    expect(setPage).toHaveBeenNthCalledWith(1, 1);
    expect(setPage).toHaveBeenNthCalledWith(2, 3);
  });

  it("disables previous on the first page", async () => {
    const view = await render(
      <Pagination page={0} pageSize={2} resultCount={2} setPage={setPage} />,
    );

    expect(view.getByText("Previous")).not.toBeNull();
    expect(document.querySelectorAll("button")[0]!.hasAttribute("disabled")).toBe(true);
    document.querySelectorAll("button")[0]!.click();
    expect(setPage).not.toHaveBeenCalled();
  });

  it("disables next when the current page is not full", async () => {
    await render(<Pagination page={0} pageSize={4} resultCount={3} setPage={setPage} />);

    expect(document.body.textContent).toContain("Showing rows [ 1 .. 3 ]");
    document.querySelectorAll("button")[1]!.click();
    expect(setPage).not.toHaveBeenCalled();
  });

  it("renders the note and hides the range message for an empty result", async () => {
    const view = await render(
      <Pagination note="No more results" page={0} pageSize={4} resultCount={0} setPage={setPage} />,
    );

    expect(view.getByText("No more results")).not.toBeNull();
    expect(document.body.textContent).not.toContain("Showing rows");
  });
});
