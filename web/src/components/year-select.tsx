import { Select } from "./select";

const FIRST_YEAR = 1970;

/** Dropdown of years, this year first, back to 1970. A saved year outside that range stays selectable. */
export function YearSelect({ name, defaultValue, required, className = "" }: {
  name: string;
  defaultValue?: string | number | null;
  required?: boolean;
  className?: string;
}) {
  const current = new Date().getFullYear();
  const years = Array.from({ length: current - FIRST_YEAR + 1 }, (_, i) => String(current - i));
  const saved = defaultValue == null ? "" : String(defaultValue);
  if (saved && !years.includes(saved)) years.unshift(saved);
  return (
    <Select name={name} label="Use since (year)" defaultValue={saved} required={required} className={className}
      options={[{ value: "", label: "—" }, ...years.map((y) => ({ value: y, label: y }))]} />
  );
}
