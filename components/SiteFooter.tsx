import { CoachingCopy } from "@/components/CoachingCopy";
import { SITE_NAME } from "@/lib/site";

/** Public footer: no app tabs (those exist only after login). */
export default function SiteFooter() {
  return (
    <footer className="site-footer">
      <div className="container footer-inner">
        <p>
          <strong>{SITE_NAME}</strong><CoachingCopy text="— practice residency interviews, get specific feedback, and refine your story. No Match guarantee; coaching only." /></p>
      </div>
    </footer>
  );
}
