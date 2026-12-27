"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Fragment, useEffect, type ReactNode } from "react";
import { signOut } from "@/app/(auth)/actions";
import { AreaMenu } from "@/components/areas";
import { JobBar } from "@/components/claude";
import { LibraryProvider, useKept, useLibrary } from "@/lib/library";
import { APP_NAME, UNREACHABLE } from "@/lib/app-name";

const NAV = [
  ["/guide", "Field guide"],
  ["/theories", "Theories"],
  ["/papers", "Papers"],
  ["/researchers", "Researchers"],
  ["/new-research", "New research"],
  ["/notes", "Notes"],
  ["/ask", "Ask Claude"],
] as const;

function Header() {
  const path = usePathname();
  const router = useRouter();
  const { radar } = useLibrary();
  const [query, setQuery] = useKept("search", "");
  const fresh = [...radar.values()].filter((x) => x.state === "new").length;

  // The search box empties when the user leaves the results.
  useEffect(() => {
    if (path !== "/search") setQuery("");
  }, [path, setQuery]);

  return (
    <header className="top">
      <a className="skip" href="#content">
        Skip to the page
      </a>
      <div className="wrap">
        <div className="brand">
          {APP_NAME}
        </div>
        <AreaMenu />
        <input
          className="gq"
          type="search"
          placeholder="Search everything"
          aria-label="Search everything"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            if (path !== "/search" && e.target.value.trim()) router.push("/search");
          }}
        />
        <div className="tools">
          <Link href="/connect">Setup</Link>
          <Link href="/account">Account</Link>
          {/* On a phone, signing out is on the Account page. */}
          <form className="wide-only" action={signOut}>
            <button className="sm">Sign out</button>
          </form>
        </div>
        <nav className="nav" aria-label="Main">
          {NAV.map(([href, label]) => {
            const on = path === href || path.startsWith(`${href}/`);
            return (
              <Link key={href} href={href} className={on ? "on" : undefined} aria-current={on ? "page" : undefined}>
                {label}
                {href === "/new-research" && fresh ? <b>{fresh}</b> : null}
              </Link>
            );
          })}
        </nav>
      </div>
    </header>
  );
}

/** Shown until Claude has reached the library once, because nothing works before that. */
function FirstSteps() {
  const { neverConnected, loaded } = useLibrary();
  const path = usePathname();
  if (!neverConnected || !loaded || path === "/connect") return null;
  return (
    <div className="bar" style={{ position: "static" }}>
      <div className="wrap">
        <span>Claude is not connected to your library yet.</span>
        <Link className="btn sm" href="/connect">
          Set up Claude
        </Link>
      </div>
    </div>
  );
}

function Main({ children }: { children: ReactNode }) {
  const { offline, loaded, reload, profile, actions } = useLibrary();
  return (
    <main id="content" tabIndex={-1} style={{ outline: "none" }}>
      {offline ? (
        <div className="wrap">
          <div className="warn" role="alert">
            <b>Your library can’t be reached right now.</b> {loaded ? "What you see may be out of date. " : ""}
            {UNREACHABLE}{" "}
            <button className="sm" onClick={() => reload()}>
              Try again
            </button>
          </div>
        </div>
      ) : null}
      {loaded && profile?.archived_at ? (
        <div className="wrap">
          <div className="note" role="status">
            <b>This area is archived.</b>{" "}
            <button className="sm" onClick={() => actions.archiveArea(profile.id, false)}>
              Bring it back
            </button>
          </div>
        </div>
      ) : null}
      {loaded ? (
        // Every area starts with fresh forms.
        <Fragment key={profile?.id}>{children}</Fragment>
      ) : offline ? null : (
        <div className="wrap">
          <p className="mute" style={{ padding: "40px 0" }}>
            Loading your library…
          </p>
        </div>
      )}
    </main>
  );
}

export function Shell({ userId, email, canStart, children }: { userId: string; email: string; canStart: boolean; children: ReactNode }) {
  return (
    <LibraryProvider key={userId} userId={userId} email={email} canStart={canStart}>
      <Header />
      <JobBar />
      <FirstSteps />
      <Main>{children}</Main>
    </LibraryProvider>
  );
}
