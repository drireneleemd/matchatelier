import type { Metadata } from "next";
import WorkspacePlaceholder from "@/components/WorkspacePlaceholder";
import { WORKSPACES } from "@/lib/site";

const workspace = WORKSPACES.find((w) => w.href === "/feedback")!;

export const metadata: Metadata = {
  title: `${workspace.label} — MatchAtelier`,
  description: workspace.tagline,
};

export default function Page() {
  return <WorkspacePlaceholder workspace={workspace} />;
}
