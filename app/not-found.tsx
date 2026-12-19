import Link from "next/link";

export default function NotFound() {
  return (
    <div className="container-page pt-20">
      <h1 className="text-4xl font-extrabold tracking-tight">
        We can&apos;t find that page
      </h1>
      <p className="mt-4 text-muted">It may have moved or sold out.</p>
      <Link href="/" className="btn btn-primary mt-8">
        Back to the store
      </Link>
    </div>
  );
}
