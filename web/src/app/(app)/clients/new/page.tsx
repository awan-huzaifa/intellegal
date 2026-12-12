import type { Metadata } from "next";
import { PageHeader } from "@/components/ui";
import { createClient } from "@/lib/supabase/server";
import { ClientForm } from "../client-form";
import { getNationalities, getNextCodes } from "../next-codes";

export const metadata: Metadata = { title: "Add client · Clients" };

export default async function NewClientPage() {
  const supabase = await createClient();
  const [nextCodes, nationalities] = await Promise.all([getNextCodes(supabase), getNationalities(supabase)]);

  return (
    <main className="mx-auto max-w-4xl space-y-6 px-4 py-8 sm:px-8">
      <PageHeader eyebrow="Clients" title="Add client">
        The code fills in from the first letter of the name. You can change it.
      </PageHeader>
      <ClientForm nextCodes={nextCodes} nationalities={nationalities} />
    </main>
  );
}
