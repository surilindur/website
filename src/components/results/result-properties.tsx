import type { TemplateRenderer } from "@idsm-src/template-renderer";
import type * as RDF from "@rdfjs/types";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useMemo } from "react";
import { Pagination } from "@/components/results/pagination";
import { ResultTerm } from "@/components/results/result-term";

function ResultProperties(props: {
  page: number;
  pageSize: number;
  properties: { predicate: RDF.Term | undefined; object: RDF.Term | undefined }[];
  renderer: TemplateRenderer;
  setPage: (page: number) => void;
}) {
  const rows = useMemo(
    () =>
      props.properties.map((p, i) => (
        <TableRow key={i}>
          <TableCell>
            <ResultTerm renderer={props.renderer} term={p.predicate} />
          </TableCell>
          <TableCell>
            <ResultTerm renderer={props.renderer} term={p.object} />
          </TableCell>
        </TableRow>
      )),
    [props.properties, props.renderer],
  );

  return (
    <div className="flex flex-col gap-2">
      <div className="rounded-md border overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Property</TableHead>
              <TableHead>Value</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>{rows}</TableBody>
        </Table>
      </div>
      <Pagination
        page={props.page}
        pageSize={props.pageSize}
        resultCount={props.properties.length}
        setPage={props.setPage}
      />
    </div>
  );
}

export { ResultProperties };
