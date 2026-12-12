import type { Gender } from "@prisma/client";
import { GENDER_LABEL } from "@/lib/rules";

/** Radio buttons (single choice) or checkboxes (multi choice) for gender. */
export function GenderChoices({
  name,
  legend,
  multiple = false,
  selected = [],
}: {
  name: string;
  legend: string;
  multiple?: boolean;
  selected?: Gender[];
}) {
  return (
    <fieldset className="grid gap-2">
      <legend className="mb-2 text-sm font-medium">{legend}</legend>
      <div className="flex flex-wrap gap-2">
        {(Object.keys(GENDER_LABEL) as Gender[]).map((g) => (
          <label
            key={g}
            className="flex cursor-pointer items-center gap-2 rounded-full border bg-card px-3 py-1.5 text-sm has-checked:border-primary has-checked:bg-primary/10 has-focus-visible:ring-[3px] has-focus-visible:ring-ring/50"
          >
            <input
              type={multiple ? "checkbox" : "radio"}
              name={name}
              value={g}
              defaultChecked={selected.includes(g)}
              required={!multiple}
              className="accent-primary"
            />
            {GENDER_LABEL[g]}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
