/** Stages of an opposition, stored as "Opposed - <stage>". */
const OPPOSED_STAGES = ["TM 5 Received", "TM 6 Filed", "Evidence Received", "Evidence Filed", "Hearing"];

/** Choices in the trademark form's Status dropdown. A choice with `options` is shown as a group. */
export const STATUS_CHOICES: { label: string; options?: string[] }[] = [
  { label: "Pending" },
  { label: "Response Filed" },
  { label: "Accepted" },
  { label: "Published" },
  { label: "Opposed", options: ["Opposed", ...OPPOSED_STAGES.map((s) => `Opposed - ${s}`)] },
  { label: "Registered" },
  { label: "Abandoned" },
  { label: "Refused" },
];

export const STATUSES = STATUS_CHOICES.flatMap((c) => c.options ?? [c.label]);
