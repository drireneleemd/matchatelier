import type { FeedbackService } from "./service";
/** Retired inline runtime; existing reports remain readable through owner RLS. */
export async function createFeedbackServiceForUser(): Promise<{service:FeedbackService;userId:string}|null> {
 return null;
}
