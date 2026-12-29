import { Field } from "@/components/Field";
import { NativeSelect } from "@/components/ui/native-select";
import { CITY_NAMES, DEFAULT_CITY, launchCity } from "@/lib/cities";

/** City picker. While spark is in one city, it just says which one. */
export function CityField({ defaultValue, hint }: { defaultValue?: string; hint?: string }) {
  const value = (defaultValue && launchCity(defaultValue)?.city) || DEFAULT_CITY.city;
  if (CITY_NAMES.length === 1) {
    return (
      <div className="grid gap-2">
        <span className="text-sm font-medium">City</span>
        <input type="hidden" name="city" value={value} />
        <p className="flex h-9 items-center text-sm">{value}</p>
        <p className="text-xs text-muted-foreground">{hint ?? `spark is in ${value} for now. More cities soon.`}</p>
      </div>
    );
  }
  return (
    <Field id="city" label="City" hint={hint}>
      <NativeSelect id="city" name="city" required defaultValue={value} className="w-full">
        {CITY_NAMES.map((c) => (
          <option key={c} value={c}>{c}</option>
        ))}
      </NativeSelect>
    </Field>
  );
}
