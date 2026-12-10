"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { HOME, TOOLS, type IconName, type NavItem } from "@/lib/tools";
import { signOut } from "@/app/login/actions";

const ICONS: Record<IconName, React.ReactNode> = {
  home: <path d="M4 10.5L12 4l8 6.5V19a1 1 0 01-1 1h-4.5v-5.5h-5V20H5a1 1 0 01-1-1v-8.5z" />,
  shield: <path d="M12 3l7 3v5c0 4.5-3 8.5-7 10-4-1.5-7-5.5-7-10V6l7-3z M9 12l2 2 4-4" />,
  folder: <path d="M3 7a2 2 0 012-2h4l2 2h8a2 2 0 012 2v8a2 2 0 01-2 2H5a2 2 0 01-2-2V7z" />,
  calendar: <path d="M7 3v3M17 3v3M4 8h16M5 5h14a1 1 0 011 1v13a1 1 0 01-1 1H5a1 1 0 01-1-1V6a1 1 0 011-1z" />,
  users: <path d="M16 19v-1a4 4 0 00-4-4H7a4 4 0 00-4 4v1M9.5 10a3 3 0 100-6 3 3 0 000 6zM21 19v-1a4 4 0 00-3-3.9M16 4.1a3 3 0 010 5.8" />,
  file: <path d="M14 3H6a1 1 0 00-1 1v16a1 1 0 001 1h12a1 1 0 001-1V8l-5-5zM14 3v5h5M9 13h6M9 17h6" />,
};

export function Icon({ name, className = "h-5 w-5" }: { name: IconName; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round"
      strokeLinejoin="round" className={`shrink-0 ${className}`} aria-hidden>
      {ICONS[name]}
    </svg>
  );
}

function NavLink({ item, pathname, onNavigate }: { item: NavItem; pathname: string; onNavigate?: () => void }) {
  const inSection = pathname === item.href || pathname.startsWith(item.href + "/");
  const [expanded, setExpanded] = useState(inSection);

  // Opening a page inside the tool (e.g. from Home) expands it.
  useEffect(() => {
    if (inSection) setExpanded(true);
  }, [inSection]);

  const rowClass = `flex w-full items-center gap-3 rounded-md px-3 py-2 text-left text-sm transition ${
    inSection ? "bg-accent text-white shadow-[inset_3px_0_0_var(--color-accent-300)]" : "text-white/70 hover:bg-ink-2 hover:text-white"}`;

  if (!item.pages) {
    return (
      <Link href={item.href} onClick={onNavigate} title={item.description} className={rowClass}>
        <Icon name={item.icon} />
        {item.name}
      </Link>
    );
  }

  return (
    <div>
      <button type="button" onClick={() => setExpanded((v) => !v)} title={item.description}
        aria-expanded={expanded} className={rowClass}>
        <Icon name={item.icon} />
        <span className="flex-1">{item.name}</span>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"
          className={`h-4 w-4 shrink-0 transition-transform ${expanded ? "rotate-180" : ""}`} aria-hidden>
          <path d="M6 9l6 6 6-6" />
        </svg>
      </button>
      {expanded && (
        <div className="ml-[22px] mt-1 space-y-0.5 border-l border-line-dark pl-3">
          {item.pages?.map((p) => {
            const active = pathname === p.href;
            return (
              <Link key={p.href} href={p.href} onClick={onNavigate}
                className={`block rounded px-2 py-1.5 text-[13px] transition ${
                  active ? "font-medium text-white" : "text-white/55 hover:text-white"}`}>
                {p.name}
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}

function Nav({ email, onNavigate }: { email: string | null; onNavigate?: () => void }) {
  const pathname = usePathname();
  return (
    <div className="flex h-full flex-col bg-ink text-white">
      <div className="border-b border-line-dark px-5 py-5">
        <Link href={HOME.href} onClick={onNavigate}>
          <Image src="/brand/logo-reversed.svg" alt="Intellegal Pakistan" width={289} height={100} className="h-10 w-auto" priority />
        </Link>
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-5">
        <NavLink item={HOME} pathname={pathname} onNavigate={onNavigate} />
        <p className="px-3 pb-2 pt-5 text-[11px] font-medium uppercase tracking-[0.14em] text-white/40">Tools</p>
        {TOOLS.map((tool) => (
          <NavLink key={tool.href} item={tool} pathname={pathname} onNavigate={onNavigate} />
        ))}
      </nav>

      <div className="border-t border-line-dark px-5 py-4 text-xs">
        {email && <p className="truncate text-white/60" title={email}>{email}</p>}
        <form action={signOut}>
          <button className="mt-1 text-white/80 underline-offset-4 hover:text-white hover:underline">Sign out</button>
        </form>
      </div>
    </div>
  );
}

export function Sidebar({ email }: { email: string | null }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      {/* Desktop */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 lg:block">
        <Nav email={email} />
      </aside>

      {/* Mobile top bar + drawer */}
      <div className="sticky top-0 z-30 flex items-center justify-between border-b border-line-dark bg-ink px-4 py-3 lg:hidden">
        <Image src="/brand/logo-reversed.svg" alt="Intellegal Pakistan" width={289} height={100} className="h-8 w-auto" />
        <button onClick={() => setOpen(true)} aria-label="Open menu" className="rounded p-1 text-white/80 hover:text-white">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} className="h-6 w-6"><path d="M4 7h16M4 12h16M4 17h16" /></svg>
        </button>
      </div>
      {open && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-ink/50" onClick={() => setOpen(false)} />
          <aside className="absolute inset-y-0 left-0 w-64">
            <Nav email={email} onNavigate={() => setOpen(false)} />
          </aside>
        </div>
      )}
    </>
  );
}
