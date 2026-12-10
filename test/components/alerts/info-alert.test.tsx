import { afterEach, describe, expect, it } from "vitest";
import { render, cleanup } from "vitest-browser-react";
import { InfoAlert } from "@/components/alerts/info-alert";

describe("InfoAlert", () => {
  afterEach(() => cleanup());

  it("renders the message", async () => {
    const { container } = await render(<InfoAlert message="Heads up" />);

    expect(container.querySelector('[role="alert"]')?.textContent).toContain("Heads up");
  });
});
