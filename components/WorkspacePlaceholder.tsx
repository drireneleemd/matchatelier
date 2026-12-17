import Link from "next/link";
import type { Workspace } from "@/lib/site";

export default function WorkspacePlaceholder({ workspace }: { workspace: Workspace }) {
  return (
    <section className="placeholder" aria-labelledby="workspace-heading">
      <p className="eyebrow">Workspace · {workspace.milestone}</p>
      <h1 id="workspace-heading">{workspace.label}</h1>
      <p className="lede">{workspace.tagline}</p>
      <p className="status-note" role="status">{workspace.status}</p>
      <p>
        Nothing to enter here yet — this page is the shell only, with no
        accounts, questions, or feedback behind it. When it opens, pilot
        users get one full interview session with the entire feature set,
        including comprehensive summary feedback.
      </p>
      <p><Link href="/" className="button-link">Back to home</Link></p>
    </section>
  );
}
