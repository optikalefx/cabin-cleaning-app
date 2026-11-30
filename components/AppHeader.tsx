import { logout } from "@/app/actions";

export function AppHeader() {
  return (
    <header className="flex items-center justify-between px-5 pt-5">
      <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-ink-soft">Cabins</p>
      <form action={logout}>
        <button
          type="submit"
          className="text-sm font-semibold text-forest underline-offset-4 hover:underline"
        >
          Log out
        </button>
      </form>
    </header>
  );
}
