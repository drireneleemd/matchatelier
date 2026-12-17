import Link from "next/link";

export default function NotFound() {
  return (
    <section>
      <h1>Page not found</h1>
      <p>That page does not exist yet.</p>
      <p><Link href="/" className="button-link">Back to home</Link></p>
    </section>
  );
}
