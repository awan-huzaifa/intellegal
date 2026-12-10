import Link from "next/link";

export function PageHeader({ eyebrow, title, children }: { eyebrow: string; title: string; children?: React.ReactNode }) {
  return (
    <header>
      <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-accent">{eyebrow}</p>
      <h1 className="mt-1 font-serif text-3xl text-ink sm:text-4xl">{title}</h1>
      {children && <div className="mt-2 max-w-2xl text-sm text-mute">{children}</div>}
    </header>
  );
}

export function Stat({ label, value, hint, href, tone = "default" }: {
  label: string;
  value: React.ReactNode;
  hint?: React.ReactNode;
  href?: string;
  tone?: "default" | "accent" | "warning" | "success";
}) {
  const valueColor = { default: "text-ink", accent: "text-accent", warning: "text-warning", success: "text-success" }[tone];
  const body = (
    <>
      <p className="text-[11px] uppercase tracking-[0.12em] text-mute">{label}</p>
      <p className={`mt-1 font-serif text-3xl tabular-nums ${valueColor}`}>{value}</p>
      {hint && <p className="mt-1 text-xs text-mute">{hint}</p>}
    </>
  );
  const cls = "block rounded-lg border border-line bg-white px-4 py-4";
  return href ? (
    <Link href={href} className={`${cls} transition hover:border-accent-300 hover:shadow-sm`}>{body}</Link>
  ) : (
    <div className={cls}>{body}</div>
  );
}

export function Card({ title, action, children }: { title: string; action?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="rounded-lg border border-line bg-white">
      <div className="flex items-center justify-between border-b border-line px-4 py-3">
        <h2 className="font-serif text-lg text-ink">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

export const linkCls = "text-xs font-medium text-accent underline-offset-4 hover:underline";
