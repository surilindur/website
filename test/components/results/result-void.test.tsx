import { afterEach, describe, expect, it, vi } from "vitest";
import { render, cleanup } from "vitest-browser-react";

const successAlertSpy = vi.hoisted(() => vi.fn());
vi.mock("@/components/alerts/success-alert", () => ({
  SuccessAlert: (props: { message: string }) => successAlertSpy(props),
}));

import { ResultVoid } from "@/components/results/result-void";

describe("ResultVoid", () => {
  afterEach(() => {
    successAlertSpy.mockReset();
    cleanup();
  });

  it("shows a success alert with the duration in seconds", async () => {
    await render(<ResultVoid result={{ type: "void", duration: 1_250 }} />);

    expect(successAlertSpy).toHaveBeenCalledWith(
      expect.objectContaining({ message: "Successfully executed in 1.25 seconds" }),
    );
  });
});
