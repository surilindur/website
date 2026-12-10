import { afterEach, describe, expect, it, vi } from "vitest";
import { render, cleanup } from "vitest-browser-react";

vi.mock("@/components/ui/button", () => ({
  Button: (props: object) => <button {...(props as Record<string, unknown>)} />,
}));

import { DataTable } from "@/components/results/data-table";

describe("DataTable", () => {
  const row = (id: number) => ({ id, label: `row-${id}` });
  const buttons = (container: HTMLElement) =>
    [...container.querySelectorAll("button")] as HTMLButtonElement[];

  afterEach(() => cleanup());

  it("renders rows and the note, and paginates in pages of 100 rows", async () => {
    const columns = [
      { accessorKey: "id", header: () => "ID" },
      { accessorKey: "label", header: () => "Label" },
    ];
    const data = Array.from({ length: 150 }, (_, i) => row(i));

    const { container } = await render(
      <DataTable columns={columns} data={data} note="Truncated to 200 rows." />,
    );

    expect(container.querySelector("th")?.textContent).toBe("ID");
    expect(container.querySelectorAll("tbody tr")).toHaveLength(100);
    expect(container.textContent).toContain("row-1");
    expect(container.textContent).toContain("Truncated to 200 rows.");
    expect(buttons(container)[0].disabled).toBe(true);
    expect(buttons(container)[1].disabled).toBe(false);

    // Second page: the previous button is enabled and next is disabled at the end.
    buttons(container)[1].click();
    await vi.waitFor(() => expect(container.querySelectorAll("tbody tr")).toHaveLength(50));
    expect(buttons(container)[0].disabled).toBe(false);
    expect(buttons(container)[1].disabled).toBe(true);
    expect(container.textContent).toContain("row-149");

    // Back to the first page.
    buttons(container)[0].click();
    await vi.waitFor(() => expect(container.textContent).toContain("row-1"));
    expect(buttons(container)[1].disabled).toBe(false);
  });

  it("renders group columns with placeholder cells alongside leaf columns", async () => {
    const columns = [
      {
        id: "group",
        header: () => "Group",
        columns: [{ accessorKey: "label", header: () => "Label" }],
      },
      { accessorKey: "id", header: () => "ID" },
    ];

    const { container } = await render(
      <DataTable columns={columns} data={[row(1)]} note={undefined} />,
    );

    expect(container.textContent).toContain("Group");
    expect(container.textContent).toContain("Label");
    expect(container.querySelector("thead")!.textContent).toBe("GroupLabelID");
    expect(container.textContent).toContain("row-1");
  });

  it("renders the empty message when there is no data and omits the note", async () => {
    const columns = [{ accessorKey: "id", header: () => "ID" }];
    const { container } = await render(<DataTable columns={columns} data={[]} note={undefined} />);

    expect(container.querySelector("tbody")?.textContent).toBe("No results.");
    expect(container.querySelector("p")).toBeNull();
  });
});
