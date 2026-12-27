import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectGroup,
  SelectItem,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { useId } from "react";
import { FieldLabel } from "@/components/ui/field";

function SelectOne<T extends Record<string, string>>(props: {
  label: string;
  value: keyof T | undefined;
  items: T;
  disabled: boolean;
  onChange: (value: keyof T | undefined) => void;
}) {
  const uuid = useId();

  return props.value ? (
    <>
      <FieldLabel htmlFor={uuid}>{props.label}</FieldLabel>
      <Select
        id={uuid}
        items={props.items}
        value={props.value}
        disabled={props.disabled}
        onValueChange={(v) => props.onChange(v ?? undefined)}
      >
        <SelectTrigger className="w-full">
          <SelectValue />
        </SelectTrigger>
        <SelectContent alignItemWithTrigger>
          <SelectGroup>
            {Object.entries(props.items).map(([value, label]) => (
              <SelectItem key={label} value={value}>
                {label}
              </SelectItem>
            ))}
          </SelectGroup>
        </SelectContent>
      </Select>
    </>
  ) : (
    // The placeholder is transient loading state, not real content: hide it and announce busy.
    <div aria-busy="true">
      <FieldLabel>{props.label}</FieldLabel>
      <Skeleton className="h-4 w-full rounded-full" aria-hidden="true" />
    </div>
  );
}

export { SelectOne };
