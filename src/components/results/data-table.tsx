import {
  useTable,
  columnFilteringFeature,
  filterFn_includesString,
  createPaginatedRowModel,
  rowPaginationFeature,
  tableFeatures,
  type ColumnDef,
  type RowData,
} from "@tanstack/react-table";
import { Pagination } from "@/components/results/pagination";
import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

const features = tableFeatures({
  columnFilteringFeature,
  filterFns: { includesString: filterFn_includesString },
  paginatedRowModel: createPaginatedRowModel(),
  rowPaginationFeature,
});

const pageSize = 100;

type DataTableFeatures = typeof features;

function DataTable<TData extends RowData>(props: {
  columns: ColumnDef<DataTableFeatures, TData>[];
  data: TData[];
  note: string | undefined;
}) {
  const table = useTable({
    features,
    data: props.data,
    columns: props.columns,
    initialState: {
      pagination: { pageIndex: 0, pageSize },
    },
  });

  return (
    <div>
      <div className="overflow-hidden rounded-md border">
        <Table>
          {/* The caption gives the table an accessible name; screen readers announce it
              when focus enters the table region. */}
          <TableCaption>{props.note}</TableCaption>
          <TableHeader>
            {table.getHeaderGroups().map((headerGroup) => (
              <TableRow key={headerGroup.id}>
                {headerGroup.headers.map((header) => (
                  <TableHead key={header.id} className="px-0 w-0">
                    {header.isPlaceholder ? null : <table.FlexRender header={header} />}
                  </TableHead>
                ))}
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
