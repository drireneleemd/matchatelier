import type { Metadata } from "next";
import WorkspacePlaceholder from "@/components/WorkspacePlaceholder";
import { WORKSPACES } from "@/lib/site";
import { requireUser } from "@/lib/auth/require-user";

const workspace = WORKSPACES.find((w) => w.href === "/practice")!;

export const metadata: Metadata = {
  title: `${workspace.label} — MatchAtelier`,
  description: workspace.tagline,
};

export default async function Page() {
  await requireUser("/practice");
  return <WorkspacePlaceholder workspace={workspace} />;
}
