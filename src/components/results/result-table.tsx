import type * as RDF from "@rdfjs/types";
import { createColumnHelper, type ColumnDef, type RowData } from "@tanstack/react-table";
import { DataTable, type DataTableFeatures } from "@/components/results/data-table";
import { ResultTerm } from "@/components/results/result-term";
import { useMemo } from "react";
import { InfoAlert } from "@/components/alerts/info-alert";
import { formatDuration } from "@/logic/helpers";
import type { QueryResult } from "@/logic/types";
import type { TemplateRenderer } from "@idsm-src/template-renderer";
import { Button } from "@/components/ui/button";
import { IconArrowsUpDown } from "@tabler/icons-react";

type RowType = Record<string, RDF.Term>;
type RowModel = RowType & RowData;

const columnHelper = createColumnHelper<DataTableFeatures, RowModel>();

const quadVariables: RDF.QuadTermName[] = ["subject", "predicate", "object", "graph"];

function ResultTable(props: { result: QueryResult; renderer: TemplateRenderer }) {
  const view = useMemo(():
    | { columns: ColumnDef<DataTableFeatures, RowModel>[]; data: RowModel[]; note: string }
    | undefined => {
    if (props.result.type === "bindings") {
      return {
        columns: columnHelper.columns(
          props.result.variables.map((v) =>
            columnHelper.accessor(v.value, {
              header: ({ column }) => (
                <Button
                  variant="ghost"
                  onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
                  className="px-2"
                >
                  {v.value}
                  <IconArrowsUpDown className="ml-2 size-4 text-muted-foreground" />
                </Button>
              ),
              cell: ({ row }) => (
                <ResultTerm term={row.getValue(v.value)} renderer={props.renderer} />
              ),
            }),
          ),
        ),
        data: props.result.bindings.map((bindings) => {
          const record: RowType = {};
          for (const [key, value] of bindings) {
            record[key.value] = value;
          }
          return record;
        }),
        note: `Query returned ${props.result.bindings.length} solution mappings in ${formatDuration(props.result.duration)} seconds`,
      };
    } else if (props.result.type === "quads") {
      return {
        columns: columnHelper.columns(
          quadVariables.map((v) =>
            columnHelper.accessor(v, {
              header: () => v,
              cell: ({ row }) => <ResultTerm term={row.getValue(v)} renderer={props.renderer} />,
            }),
          ),
        ),
        data: props.result.quads.map((quad) => ({
          subject: quad.subject,
          predicate: quad.predicate,
          object: quad.object,
          graph: quad.graph,
        })),
        note: `Query returned ${props.result.quads.length} quads in ${formatDuration(props.result.duration)} seconds`,
      };
    }
    return undefined;
  }, [props.result, props.renderer]);

  return view ? (
    <DataTable columns={view.columns} data={view.data} note={view.note} />
  ) : (
    <InfoAlert message={`Unsupported result type ${props.result.type}`} />
  );
}

export { ResultTable };
