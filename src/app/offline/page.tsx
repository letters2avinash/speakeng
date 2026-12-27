export const metadata = { title: "Offline" };

export default function OfflinePage() {
  return (
    <section className="mx-auto max-w-md px-6 py-24 text-center">
      <h1 className="text-2xl font-semibold">You are offline</h1>
      <p className="mt-3 text-ink-700">
        Check your connection. Lessons you already opened may still be available.
      </p>
    </section>
  );
}
