"use client";
import { CoachingCopy } from "./CoachingCopy";
import { useMessages } from "./LocaleProvider";
import { useActionState } from "react";
import { saveStory, type StoryState } from "@/app/(app)/story/actions";
import type { StoryView } from "@/lib/stories";
export default function StoryForm({ story }: { story?: StoryView }) {
  const t = useMessages();
  const [state, action, pending] = useActionState<StoryState, FormData>(saveStory, {});
  return <form action={action} className="card">
    <input type="hidden" name="storyId" value={story?.id ?? ""} />
    <input type="hidden" name="baseRevision" value={story?.revision ?? 0} />
    <label htmlFor="story-title">{t.storyTitle}</label>
    <input lang="en" id="story-title" name="title" required maxLength={160} defaultValue={story?.title ?? ""} />
    <label htmlFor="story-text">{t.experience}</label>
    <textarea lang="en" id="story-text" name="text" required maxLength={12000} rows={12}
      defaultValue={story?.text ?? ""} />
    <p>{t.storyHelp}</p>
    {state.error ? <p role="alert"><CoachingCopy text={state.error} notice /></p> : null}
    {state.saved ? <p role="status">{t.storySaved}</p> : null}
    <button type="submit" disabled={pending}>{pending ? t.saving : t.saveStory}</button>
  </form>;
}
