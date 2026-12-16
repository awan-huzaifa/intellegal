/** Stages of an opposition, stored as "Opposed - <stage>". */
const OPPOSED_STAGES = ["TM 5 Received", "TM 6 Filed", "Evidence Received", "Evidence Filed", "Hearing"]
  .map((s) => ({ value: `Opposed - ${s}`, label: s, parent: "Opposed" }));

/** Choices in the trademark form's Status dropdown. `parent` = shown under that choice, only once it's hovered. */
export const STATUS_OPTIONS: { value: string; label: string; parent?: string }[] = [
  { value: "Pending", label: "Pending" },
  { value: "Response Filed", label: "Response Filed" },
  { value: "Accepted", label: "Accepted" },
  { value: "Published", label: "Published" },
  { value: "Opposed", label: "Opposed" },
  ...OPPOSED_STAGES,
  { value: "Demand Note Issued", label: "Demand Note Issued" },
  { value: "Registered", label: "Registered" },
  { value: "Abandoned", label: "Abandoned" },
  { value: "Refused", label: "Refused" },
];

export const STATUSES = STATUS_OPTIONS.map((o) => o.value);
