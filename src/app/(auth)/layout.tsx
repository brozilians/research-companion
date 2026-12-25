import type { ReactNode } from "react";
import { APP_NAME } from "@/lib/app-name";

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <header className="top">
        <div className="wrap">
          <div className="brand">{APP_NAME}</div>
        </div>
      </header>
      <main>
        <div className="wrap" style={{ maxWidth: 480, paddingTop: 40 }}>
          {children}
        </div>
      </main>
    </>
  );
}
