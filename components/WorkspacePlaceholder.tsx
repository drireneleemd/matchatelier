import Link from "next/link";
import type { Workspace } from "@/lib/site";

export default function WorkspacePlaceholder({ workspace }: { workspace: Workspace }) {
  return (
    <section className="placeholder card" aria-labelledby="workspace-heading">
      <p className="eyebrow">Workspace</p>
      <h1 id="workspace-heading">{workspace.label}</h1>
      <p className="lede">{workspace.tagline}</p>
      <p role="status">{workspace.emptyState}</p>
      <p>
        Pilot users get one full interview session with the entire feature
        set, including comprehensive summary feedback.
      </p>
      <p><Link href="/dashboard" className="button-link">Back to dashboard</Link></p>
    </section>
  );
}
