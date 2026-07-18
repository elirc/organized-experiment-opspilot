/**
 * This page provides a small credential form for the demo auth flow. It posts
 * to `src/app/api/auth/session/route.ts`.
 *
 * A junior engineer often assumes login pages are "just frontend" and misses
 * that they define the public entry point to the auth boundary.
 */

export default function LoginPage() {
  return (
    <section className="mx-auto max-w-xl rounded-[2rem] border border-slate-200 bg-white p-8 shadow-sm">
      <p className="text-sm font-medium uppercase tracking-[0.18em] text-amber-700">Sign In</p>
      <h1 className="mt-2 text-3xl font-semibold text-slate-900">Start an admin session</h1>
      <form className="mt-6 space-y-4" action="/api/auth/session" method="post">
        <label className="block">
          <span className="mb-2 block text-sm font-medium text-slate-700">Email</span>
          <input
            name="email"
            type="email"
            className="w-full rounded-2xl border border-slate-300 px-4 py-3"
            defaultValue="admin@opspilot.dev"
          />
        </label>
        <label className="block">
          <span className="mb-2 block text-sm font-medium text-slate-700">Password</span>
          <input
            name="password"
            type="password"
            className="w-full rounded-2xl border border-slate-300 px-4 py-3"
            defaultValue="ChangeMe123!"
          />
        </label>
        <button
          type="submit"
          className="rounded-full bg-slate-900 px-5 py-3 text-sm font-semibold text-white"
        >
          Create Session
        </button>
      </form>
    </section>
  );
}
