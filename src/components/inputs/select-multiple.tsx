import { Fragment } from "react/jsx-runtime";
import {
  Combobox,
  ComboboxChip,
  ComboboxChips,
  ComboboxChipsInput,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxItem,
  ComboboxList,
  ComboboxValue,
  useComboboxAnchor,
} from "@/components/ui/combobox";
import { FieldLabel } from "@/components/ui/field";
import { useId } from "react";

function SelectMultiple<T extends Record<string, string>>(props: {
  label: string;
  value: (keyof T)[];
  items: T;
  disabled: boolean;
  onChange: (value: (keyof T)[]) => void;
}) {
  const anchor = useComboboxAnchor();

  const uuid = useId();

  return (
    <>
      <FieldLabel htmlFor={uuid}>{props.label}</FieldLabel>
      <Combobox
        multiple
        autoHighlight
        id={uuid}
        disabled={props.disabled}
        items={Object.values(props.items)}
        value={props.value.map((v) => props.items[v])}
        onValueChange={(labels) => {
          const values: string[] = [];
          for (const [value, label] of Object.entries(props.items)) {
            if (labels.includes(label as T[keyof T])) {
              values.push(value);
            }
          }
          props.onChange(values);
        }}
      >
        <ComboboxChips ref={anchor} className="w-full">
          <ComboboxValue>
            {(values) => (
              <Fragment>
                {values.map((value: string) => (
                  <ComboboxChip key={value}>{value}</ComboboxChip>
                ))}
                <ComboboxChipsInput />
              </Fragment>
            )}
          </ComboboxValue>
        </ComboboxChips>
        <ComboboxContent anchor={anchor}>
          <ComboboxEmpty>No items found.</ComboboxEmpty>
          <ComboboxList>
            {(item) => (
              <ComboboxItem key={item} value={item}>
                {item}
              </ComboboxItem>
            )}
          </ComboboxList>
        </ComboboxContent>
      </Combobox>
    </>
  );
}

export { SelectMultiple };
