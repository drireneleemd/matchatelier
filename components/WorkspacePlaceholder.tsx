"use client";
import {useLocale} from "./LocaleProvider";
import {sessionPolicyCopy} from "@/lib/sessions/policy-copy";
import Link from "next/link";
import type { Workspace } from "@/lib/site";

export default function WorkspacePlaceholder({ workspace }: { workspace: Workspace }) {
  const copy=sessionPolicyCopy[useLocale()];
  return (
    <section className="placeholder card" aria-labelledby="workspace-heading">
      <p className="eyebrow">Workspace</p>
      <h1 id="workspace-heading">{workspace.label}</h1>
      <p className="lede">{workspace.tagline}</p>
      <p role="status">{workspace.emptyState}</p>
      <p>
        {copy.free} {copy.locked}
      </p>
      <p><Link href="/dashboard" className="button-link">Back to dashboard</Link></p>
    </section>
  );
}
