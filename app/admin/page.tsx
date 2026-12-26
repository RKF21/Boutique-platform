import type { Metadata } from "next";
import { AdminConsole } from "@/components/admin/admin-console";
import { PageMotion } from "@/components/motion/page-motion";
import { getAdminDashboard } from "@/lib/data/admin";
import { DISPLAY, tone } from "@/lib/design";
import { requireAdmin } from "@/lib/session";

export const metadata: Metadata = { title: "Operator console", robots: { index: false } };

export default async function AdminPage() {
  // The proxy only does an optimistic cookie redirect. THIS is the authorization boundary,
  // and every Server Action behind the console re-checks the role again.
  const session = await requireAdmin("/admin");
  const data = await getAdminDashboard();

  return (
    <PageMotion>
      <section data-chapter="obsidian" className="px-6 pt-36 pb-14 md:px-12 lg:pt-44">
        <p className="text-[0.7rem] tracking-[0.32em] text-bronze uppercase">Operator console</p>
        <h1
          data-split="load"
          className={`${DISPLAY} invisible mt-4 max-w-4xl text-5xl leading-[1.02] font-medium sm:text-7xl lg:text-8xl`}
        >
          The house, at a glance.
        </h1>
        <p className={`mt-8 max-w-xl text-lg leading-relaxed ${tone.muted}`}>
          Signed in as {session.user.email}. Reservations, stays and experiences, with every change applied on the server.
        </p>
      </section>

      <section data-chapter="stone" className="px-6 pt-16 pb-32 md:px-12 lg:pt-20">
        <div className="mx-auto max-w-7xl">
          <AdminConsole data={data} />
        </div>
      </section>
    </PageMotion>
  );
}
