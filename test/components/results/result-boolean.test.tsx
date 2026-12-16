import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { render, cleanup } from "vitest-browser-react";
import { ResultBoolean } from "@/components/results/result-boolean";

const successAlertSpy = vi.hoisted(() => vi.fn());
vi.mock("@/components/alerts/success-alert", () => ({
  SuccessAlert: (props: { message: string }) => successAlertSpy(props),
}));

const errorAlertSpy = vi.hoisted(() => vi.fn());
vi.mock("@/components/alerts/error-alert", () => ({
  ErrorAlert: (props: { error: Error }) => errorAlertSpy(props),
}));

describe("ResultBoolean", () => {
  beforeEach(() => {
    successAlertSpy.mockReset();
    errorAlertSpy.mockReset();
  });

  afterEach(() => cleanup());

  it("shows a success alert for a matching boolean result", async () => {
    await render(<ResultBoolean result={{ type: "boolean", value: true, duration: 250 }} />);

    expect(successAlertSpy).toHaveBeenCalledWith(
      expect.objectContaining({ message: "Found matching data in 0.25 seconds" }),
    );
  });

  it("shows an error alert for a non-matching boolean result", async () => {
    await render(<ResultBoolean result={{ type: "boolean", value: false, duration: 500 }} />);

    expect(errorAlertSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        error: expect.objectContaining({ message: "No matching data found in 0.50 seconds" }),
      }),
    );
  });
});
