import Link from 'next/link';

export default function Home() {
  return (
    <main className="mx-auto max-w-xl p-8">
      <h1 className="text-2xl font-semibold">EdumID Console</h1>
      <p className="mt-2 text-slate-600">
        M1 foundation — identity &amp; tenancy. Role and access are resolved by the backend.
      </p>
      <div className="mt-6 flex flex-col gap-3">
        <Link className="rounded bg-blue-600 px-4 py-2 text-center text-white" href="/signup">
          Vendor sign-up
        </Link>
        <Link className="rounded border px-4 py-2 text-center" href="/login">
          Log in
        </Link>
      </div>
    </main>
  );
}
