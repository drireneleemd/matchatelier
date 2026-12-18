import { CoachingCopy } from "@/components/CoachingCopy";
import Link from "next/link";

export default function NotFound() {
  return (
    <section>
      <h1><CoachingCopy text="Page not found" /></h1>
      <p><CoachingCopy text="That page does not exist yet." /></p>
      <p><Link href="/" className="button-link"><CoachingCopy text="Back to home" /></Link></p>
    </section>
  );
}
