import { useRef, useState } from "react";
import { AccessError, AccessFrame, AccessSubmit, PasswordInput, TextAction } from "./AccessFrame";

export default function AccessLink({ mode, ticket, sdk, auth, activeSession, onClose }) {
  const login = mode === "login";
  const [busy, setBusy] = useState(false);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [complete, setComplete] = useState(false);
  const [invalid, setInvalid] = useState(!ticket);
  const working = useRef(false);
  const request = useRef(null);

  async function submit(event) {
    event.preventDefault();
    if (working.current || !ticket || activeSession) return;
    if (!login) {
      if (password.length < 12) return setError("Use at least 12 characters for your password.");
      if (new TextEncoder().encode(password).length > 72) return setError("This password is too long. Try a shorter phrase.");
      if (password !== confirm) return setError("The passwords don’t match. Check both fields and try again.");
    }
    working.current = true;
    setBusy(true); setError("");
    try {
      const { data, error: sessionError } = await auth.getSession();
      if (sessionError || data.session) {
        setError("We couldn’t confirm that you’re signed out. Open the email link in a private window.");
        return;
      }
      if (login) {
        await sdk.verifyLoginLink(ticket);
        onClose();
      } else {
        request.current ??= crypto.randomUUID();
        const result = await sdk.completeResetLink(ticket, password, request.current);
        if (!result.completed) throw Error("Unconfirmed");
        setPassword(""); setConfirm(""); setComplete(true);
      }
    } catch (cause) {
      if (cause?.code === "INVALID_OR_EXPIRED_CODE") setInvalid(true);
      else setError(login ? "We couldn’t sign you in. Check your connection or request a new link." :
        "We couldn’t confirm the reset. Retry with the same password or return to sign in.");
    } finally {
      working.current = false;
      setBusy(false);
    }
  }

  if (activeSession) return <AccessFrame title="You’re already signed in" description="To use this link without changing your current session, open it from your email in a private browser window.">
    <AccessSubmit type="button" onClick={onClose}>Return to your workspace</AccessSubmit>
  </AccessFrame>;

  if (complete || invalid) return <AccessFrame title={complete ? "Password updated" : "Link unavailable"}
    description={complete ? "You can now sign in with your new password." : "This link may be incomplete, expired or already used. Open the latest email or ask your coordinator for a new link."}>
    <AccessSubmit type="button" onClick={onClose}>Back to sign in</AccessSubmit>
  </AccessFrame>;

  return <AccessFrame title={login ? "Sign in to ScottOne" : "Choose a new password"}
    description={login ? "Continue only if you asked for this link and received it in your own inbox. You’ll sign in on this browser." :
      "Use at least 12 characters. Choose a password you don’t use anywhere else."}>
    <form className="space-y-4" onSubmit={submit} noValidate aria-busy={busy}>
      {!login && <>
        <PasswordInput id="link-password" label="New password" autoComplete="new-password" value={password} disabled={busy}
          onChange={e => { setPassword(e.target.value); request.current = null; setError(""); }} />
        <PasswordInput id="link-confirm" label="Confirm password" autoComplete="new-password" value={confirm} disabled={busy}
          onChange={e => { setConfirm(e.target.value); setError(""); }} />
      </>}
      <AccessError message={error} />
      <AccessSubmit pending={busy && (login ? "Signing in…" : "Updating password…")}>{login ? "Continue to ScottOne" : "Update password"}</AccessSubmit>
    </form>
    <div className="mt-2 text-center"><TextAction disabled={busy} onClick={onClose}>Back to sign in</TextAction></div>
  </AccessFrame>;
}
