"use client";

import { useActionState, type ReactNode } from "react";
import type { FormState } from "@/app/(auth)/actions";

type Props = {
  action: (state: FormState, form: FormData) => Promise<FormState>;
  button: string;
  askEmail?: boolean;
  password?: "current-password" | "new-password";
  next?: string;
  sentMessage?: string;
  children?: ReactNode;
};

export function AuthForm({ action, button, askEmail = true, password, next, sentMessage, children }: Props) {
  const [state, submit, pending] = useActionState(action, {});
  if (state.sent) {
    return (
      <div className="note" role="status">
        <b>Check your email.</b> {sentMessage} We sent it to {state.sent}.
      </div>
    );
  }
  return (
    <form action={submit}>
      {state.error ? (
        <div className="warn" role="alert">
          {state.error}
        </div>
      ) : null}
      {askEmail ? (
        <>
          <label htmlFor="email">Email</label>
          <input id="email" name="email" type="email" autoComplete="email" required defaultValue={state.email} />
        </>
      ) : null}
      {password ? (
        <>
          <label htmlFor="password">
            Password {password === "new-password" ? <small>at least 8 characters</small> : null}
          </label>
          <input
            id="password"
            name="password"
            type="password"
            autoComplete={password}
            required
            minLength={password === "new-password" ? 8 : undefined}
          />
        </>
      ) : null}
      {next ? <input type="hidden" name="next" value={next} /> : null}
      <div className="row" style={{ margin: "18px 0" }}>
        <button className="pri" type="submit" disabled={pending}>
          {pending ? "One moment…" : button}
        </button>
      </div>
      {children}
    </form>
  );
}
