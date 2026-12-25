import Link from "next/link";
import type { ReactNode } from "react";
import { APP_NAME } from "@/lib/app-name";

/** The simple frame around sign-in, consent and the privacy notice. */
export function PlainPage({ wide, children }: { wide?: boolean; children: ReactNode }) {
  return (
    <>
      <header className="top">
        <div className="wrap">
          <div className="brand">{APP_NAME}</div>
        </div>
      </header>
      <main>
        <div className="wrap" style={{ maxWidth: wide ? 800 : 480, paddingTop: 40 }}>
          {children}
          {wide ? null : (
            <p className="small" style={{ marginTop: 40 }}>
              <Link href="/privacy">Privacy notice</Link>
            </p>
          )}
        </div>
      </main>
    </>
  );
}
