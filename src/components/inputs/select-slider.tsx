import { Slider } from "@/components/ui/slider";
import { Skeleton } from "@/components/ui/skeleton";
import { FieldLabel } from "@/components/ui/field";
import { useId, useMemo } from "react";

function SelectSlider(props: {
  label: string;
  value: number | undefined;
  min: number;
  max: number;
  step: number;
  disabled: boolean;
  onChange: (value: number) => void;
}) {
  const decimalPlaces = useMemo(
    () => props.step.toString(10).split(".").at(1)?.length ?? 0,
    [props.step],
  );

  const uuid = useId();

  return props.value ? (
    <>
      <FieldLabel htmlFor={uuid}>{props.label}</FieldLabel>
      <div className="flex flex-row gap-4 items-center py-1.5">
        <span className="text-sm text-muted-foreground pl-2">
          {props.value.toFixed(decimalPlaces)}
        </span>
        <Slider
          id={uuid}
          value={props.value}
          min={props.min}
          max={props.max}
          step={props.step}
          disabled={props.disabled}
          onValueChange={(v) => props.onChange(v as number)}
        />
      </div>
    </>
  ) : (
    // The placeholder is transient loading state, not real content: hide it and announce busy.
    <div aria-busy="true">
      <FieldLabel>{props.label}</FieldLabel>
      <Skeleton className="h-4 w-full rounded-full" aria-hidden="true" />
    </div>
  );
}

export { SelectSlider };
