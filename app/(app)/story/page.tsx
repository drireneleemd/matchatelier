import { CoachingCopy } from "@/components/CoachingCopy";
import { requireUser } from "@/lib/auth/require-user";
import { loadStoryBank } from "@/lib/stories";
import StoryForm from "@/components/StoryForm";
export default async function Page() {
  const { supabase, user } = await requireUser("/story");
  let bank: Awaited<ReturnType<typeof loadStoryBank>>;
  try { bank = await loadStoryBank(supabase, user.id); }
  catch { return <section><h1><CoachingCopy text="Story Bank" /></h1><p role="alert"><CoachingCopy text="Your stories could not be loaded. Please reload to retry." /></p></section>; }
  return <section><h1><CoachingCopy text="Story Bank" /></h1>
    <p><CoachingCopy text="Your pilot includes one saved story. You can return and edit it." /></p>
    <p>{bank.stories.length} / 1 <CoachingCopy text="saved stories" /></p>
    {bank.allowed ? (bank.stories.length ?
      bank.stories.map(story => <StoryForm key={story.id + ":" + story.revision} story={story} />) :
      <StoryForm />) : <p role="status"><CoachingCopy text="Story editing is available to invited pilot testers." /></p>}
    {bank.stories.length >= 1 || !bank.allowed ?
      <button disabled><CoachingCopy text="Add another story — locked" /></button> : null}
    {!bank.allowed ? bank.stories.map(s => <article className="card" key={s.id}>
      <h2>{s.title}</h2><p style={{ whiteSpace: "pre-wrap" }}>{s.text}</p>
    </article>) : null}
    <p><CoachingCopy text="Additional stories and AI story coaching are not available in this pilot." /></p>
  </section>;
}
