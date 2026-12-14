import Link from "next/link";

export default function CandidateSection({
  title,
  description,
  emptyTitle,
  emptyDescription,
  actionLabel,
  actionHref,
}: {
  title: string;
  description: string;
  emptyTitle: string;
  emptyDescription: string;
  actionLabel?: string;
  actionHref?: string;
}) {
  return (
    <section className="mx-auto max-w-6xl space-y-6">
      <div>
        <p className="text-sm font-semibold uppercase tracking-wide text-[#0B6E6E]">Candidate Portal</p>
        <h1 className="mt-2 text-3xl font-bold text-slate-900">{title}</h1>
        <p className="mt-2 max-w-2xl text-slate-600">{description}</p>
      </div>
      <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm sm:p-12">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#E6F4F3] text-2xl text-[#0B6E6E]">✦</div>
        <h2 className="mt-5 text-xl font-bold text-slate-900">{emptyTitle}</h2>
        <p className="mx-auto mt-2 max-w-lg text-sm leading-6 text-slate-500">{emptyDescription}</p>
        {actionLabel && actionHref && (
          <Link href={actionHref} className="mt-6 inline-flex rounded-lg bg-[#0B6E6E] px-5 py-3 text-sm font-semibold text-white hover:bg-[#095858]">
            {actionLabel}
          </Link>
        )}
      </div>
    </section>
  );
}
