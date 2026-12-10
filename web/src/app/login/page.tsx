"use client";

import Image from "next/image";
import { useActionState } from "react";
import { signIn } from "./actions";

export default function LoginPage() {
  const [error, action, pending] = useActionState(signIn, null);

  return (
    <main className="grid min-h-screen lg:grid-cols-2">
      <section className="hidden flex-col justify-between bg-ink p-12 text-white lg:flex">
        <Image src="/brand/logo-reversed.svg" alt="Intellegal Pakistan" width={289} height={100} className="h-14 w-auto self-start" priority />
        <div>
          <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-accent-300">Internal platform</p>
          <h1 className="mt-3 max-w-md font-serif text-4xl leading-tight">
            Tools for the practice, in one place.
          </h1>
        </div>
        <p className="text-xs text-white/40">© Intellegal Pakistan</p>
      </section>

      <section className="flex items-center justify-center bg-paper px-4 py-12">
        <form action={action} className="w-full max-w-sm space-y-5">
          <Image src="/brand/logo.svg" alt="Intellegal Pakistan" width={289} height={100} className="h-12 w-auto lg:hidden" priority />
          <div>
            <h2 className="font-serif text-3xl text-ink">Sign in</h2>
            <p className="mt-1 text-sm text-mute">Use your Intellegal account.</p>
          </div>
          <label className="block">
            <span className="text-sm font-medium text-graphite">Email</span>
            <input name="email" type="email" required autoComplete="email"
              className="mt-1 w-full rounded-md border border-line bg-white px-3 py-2 text-sm focus:border-accent focus:outline-none" />
          </label>
          <label className="block">
            <span className="text-sm font-medium text-graphite">Password</span>
            <input name="password" type="password" required autoComplete="current-password"
              className="mt-1 w-full rounded-md border border-line bg-white px-3 py-2 text-sm focus:border-accent focus:outline-none" />
          </label>
          {error && <p className="rounded-md bg-accent-50 px-3 py-2 text-sm text-danger">{error}</p>}
          <button type="submit" disabled={pending}
            className="w-full rounded-md bg-accent px-3 py-2.5 text-sm font-medium text-white transition hover:bg-accent-700 disabled:opacity-50">
            {pending ? "Signing in…" : "Sign in"}
          </button>
        </form>
      </section>
    </main>
  );
}
