import {
  useTable,
  createSortedRowModel,
  createPaginatedRowModel,
  columnFilteringFeature,
  filterFn_includesString,
  rowPaginationFeature,
  rowSortingFeature,
  sortFn_alphanumeric,
  sortFn_text,
  tableFeatures,
  type ColumnDef,
  type RowData,
  type SortingState,
} from "@tanstack/react-table";
import { Pagination } from "@/components/results/pagination";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useState } from "react";

const features = tableFeatures({
  columnFilteringFeature,
  filterFns: { includesString: filterFn_includesString },
  paginatedRowModel: createPaginatedRowModel(),
  rowPaginationFeature,
  rowSortingFeature,
  sortedRowModel: createSortedRowModel(),
  sortFns: { alphanumeric: sortFn_alphanumeric, text: sortFn_text },
});

const pageSize = 100;

type DataTableFeatures = typeof features;

function DataTable<TData extends RowData>(props: {
  columns: ColumnDef<DataTableFeatures, TData>[];
  data: TData[];
  note: string | undefined;
}) {
  const [sorting, setSorting] = useState<SortingState>([]);

  const table = useTable({
    features,
    data: props.data,
    columns: props.columns,
    initialState: {
      pagination: { pageIndex: 0, pageSize },
    },
    onSortingChange: setSorting,
    state: {
      sorting,
    },
  });

  return (
    <div>
      <div className="overflow-hidden rounded-md border">
        <Table>
          <TableHeader>
            {table.getHeaderGroups().map((headerGroup) => (
              <TableRow key={headerGroup.id}>
                {headerGroup.headers.map((header) => {
                  return (
                    <TableHead key={header.id} className="px-0 w-0">
                      {header.isPlaceholder ? null : <table.FlexRender header={header} />}
                    </TableHead>
                  );
                })}
              </TableRow>
            ))}
          </TableHeader>
          <TableBody>
            {table.getRowModel().rows?.length ? (
              table.getRowModel().rows.map((row) => (
                <TableRow key={row.id}>
                  {row.getAllCells().map((cell) => (
                    <TableCell key={cell.id} className="w-0">
                      <table.FlexRender cell={cell} />
                    </TableCell>
                  ))}
                </TableRow>
              ))
            ) : (
              <TableRow>
                <TableCell colSpan={props.columns.length} className="h-24 text-center">
                  No results.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>
      <div className="py-2">
        <Pagination
          note={props.note}
          page={table.state.pagination.pageIndex}
          pageSize={table.state.pagination.pageSize}
          resultCount={table.getRowModel().rows.length}
          setPage={(page) => table.setPageIndex(page)}
        />
      </div>
    </div>
  );
}

export { DataTable, type DataTableFeatures };
