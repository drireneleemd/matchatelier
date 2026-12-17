"use client";
import { useActionState } from "react";
import { saveStory, type StoryState } from "@/app/(app)/story/actions";
import type { StoryView } from "@/lib/stories";
export default function StoryForm({ story }: { story?: StoryView }) {
  const [state, action, pending] = useActionState<StoryState, FormData>(saveStory, {});
  return <form action={action} className="card">
    <input type="hidden" name="storyId" value={story?.id ?? ""} />
    <input type="hidden" name="baseRevision" value={story?.revision ?? 0} />
    <label htmlFor="story-title">Story title</label>
    <input id="story-title" name="title" required maxLength={160} defaultValue={story?.title ?? ""} />
    <label htmlFor="story-text">Your experience</label>
    <textarea id="story-text" name="text" required maxLength={12000} rows={12}
      defaultValue={story?.text ?? ""} />
    <p>Describe the situation, your actions, what happened, and what you learned.</p>
    {state.error ? <p role="alert">{state.error}</p> : null}
    {state.saved ? <p role="status">Story saved.</p> : null}
    <button type="submit" disabled={pending}>{pending ? "Saving…" : "Save story"}</button>
  </form>;
}
