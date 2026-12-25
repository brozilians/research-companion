import type { ReactNode } from "react";
import { signOut } from "@/app/(auth)/actions";
import { APP_NAME } from "@/lib/app-name";

export default function LibraryLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <header className="top">
        <div className="wrap">
          <div className="brand">{APP_NAME}</div>
          <form action={signOut}>
            <button className="sm">Sign out</button>
          </form>
        </div>
      </header>
      <main>{children}</main>
    </>
  );
}
