import { useEffect, useRef, useState } from "react";
import { Mail } from "lucide-react";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { Label } from "../ui/label";
import { AccessError, AccessFrame, AccessSubmit, inputStyle, PasswordInput, TextAction } from "./AccessFrame";

const pendingText = { email: "Checking email…", password: "Signing in…", send: "Requesting code…", code: "Verifying…" };

function messageFor(action, error) {
  if (["QUOTA_EXCEEDED", "DISCOVERY_LIMIT", "RATE_LIMITED", "TOO_MANY_REQUESTS"].includes(error?.code)) {
    return "Too many attempts. Wait a few minutes and try again.";
  }
  if (error?.code === "INVALID_OR_EXPIRED_CODE") return "That code is incorrect or expired. Try the latest code or request another.";
  if (error?.code === "SERVICE_UNAVAILABLE") return "This sign-in option is temporarily unavailable. Try another option or try again later.";
  if (action === "password") return "We couldn’t sign you in. Check your password or try again.";
  if (action === "email") return "We couldn’t check your email. Check your connection and try again.";
  if (action === "send") return "We couldn’t confirm your request. Check your inbox or try again.";
  return "We couldn’t verify that code. Check your connection and use the latest code, or request another.";
}

function EmailHelp({ onBack }) {
  return <AccessFrame title="Find your email" description="Search your inboxes for a ScottOne order confirmation. The address that received it may be the one you used to sign in.">
    <div className="space-y-5 text-[15px] leading-relaxed text-neutral-700">
      <p>Any Scott International sales coordinator can look up your business and send a sign-in link to your registered email.</p>
      <div className="rounded-xl bg-neutral-50 p-4">
        <p className="mb-2 font-semibold text-neutral-950">Can’t access that inbox?</p>
        <a className="break-all text-[#ae1522] underline underline-offset-4" href="mailto:info@scottinternational.com">info@scottinternational.com</a>
        <p className="mt-2 text-sm">Include your business name. Never share a password or sign-in code.</p>
      </div>
      <TextAction onClick={onBack}>Back to sign in</TextAction>
    </div>
  </AccessFrame>;
}

export default function EmailSignIn({ sdk, auth, initialEmail = "", onAccount }) {
  const [email, setEmail] = useState(initialEmail);
  const [step, setStep] = useState("email");
  const [route, setRoute] = useState("");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [pending, setPending] = useState("");
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);
  const [deadline, setDeadline] = useState(0);
  const [cooldown, setCooldown] = useState(0);
  const form = useRef(null);
  const request = useRef(null);
  const running = useRef(false);
  const epoch = useRef(0);
  const address = email.trim().toLowerCase();
  const staff = route === "staff";
  const codeOnly = route === "code_only";

  // A return from the mail app should keep the requested challenge but no typed secrets.
  useEffect(() => {
    const hide = () => {
      if (document.hidden) { setPassword(""); setCode(""); }
    };
    document.addEventListener("visibilitychange", hide);
    return () => { epoch.current++; document.removeEventListener("visibilitychange", hide); };
  }, []);
  useEffect(() => {
    if (!deadline) return;
    const tick = () => {
      const remaining = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
      setCooldown(remaining);
      if (!remaining) setDeadline(0);
    };
    const timer = setInterval(tick, 1000);
    document.addEventListener("visibilitychange", tick);
    return () => { clearInterval(timer); document.removeEventListener("visibilitychange", tick); };
  }, [deadline]);
  useEffect(() => {
    if (error && !pending) form.current?.querySelector("input:not([type=hidden])")?.focus();
  }, [error, pending]);

  function waitForResend(seconds) {
    const delay = Number.isFinite(seconds) && seconds > 0 ? Math.ceil(seconds) : 60;
    setCooldown(delay); setDeadline(Date.now() + delay * 1000);
  }

  function move(next) {
    setStep(next); setError(""); setPassword(""); setCode("");
    if (next === "email") {
      setSent(false); setDeadline(0); setCooldown(0); setRoute(""); request.current = null;
    }
  }

  async function run(action) {
    if (running.current || (action === "send" && cooldown)) return;
    const ticket = ++epoch.current;
    running.current = true;
    setPending(action); setError("");
    try {
      if (action === "email") {
        if (address.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address)) {
          setError("Enter a valid email address."); return;
        }
        const { next } = await sdk.discoverLogin(address, "web");
        if (epoch.current !== ticket) return;
        if (next === "not_found") {
          setError("We couldn’t find an account with this email. Check the spelling or try another address.");
        } else if (next === "get_help") {
          setError("We couldn’t start sign-in for this email. Check your invitation or contact support.");
        } else if (["sign_in", "staff", "code_only"].includes(next)) {
          setEmail(address); setRoute(next); move("password");
        } else throw Error("Unknown response");
      } else if (action === "password") {
        if (!password) { setError("Enter your password."); return; }
        const result = await auth.signInWithPassword({ email: address, password });
        if (result.error) throw result.error;
        setPassword("");
      } else if (action === "send") {
        setPassword(""); setCode("");
        request.current ??= crypto.randomUUID();
        const result = await sdk.requestLoginCode(address, request.current);
        if (epoch.current !== ticket) return;
        if (!result.accepted) throw Error("Not accepted");
        request.current = null;
        waitForResend(result.retry_after); setSent(true); move("code");
      } else if (action === "code") {
        if (!/^\d{8}$/.test(code)) { setError("Enter all eight digits of the sign-in code."); return; }
        await sdk.verifyLoginCode(address, code);
        setCode("");
      }
    } catch (cause) {
      if (epoch.current !== ticket) return;
      if (["QUOTA_EXCEEDED","RATE_LIMITED"].includes(cause?.code) && action === "send") {
        request.current = null;
        waitForResend(cause.retry_after);
      }
      if (action === "code") setCode("");
      setError(messageFor(action, cause));
    } finally {
      if (ticket === epoch.current) { setPending(""); running.current = false; }
    }
  }

  if (step === "help") return <EmailHelp onBack={() => move("email")} />;
  const busy = !!pending;
  const submit = step === "password" && codeOnly ? "send" : step;
  const title = step === "email" ? "Sign in" : step === "code" ? "Enter your code" : "Welcome back";
  const description = step === "email" ? "Enter your email to continue to your workspace." : <>
    <div className="flex items-center justify-between gap-3 rounded-xl bg-neutral-100 px-3">
      <span className="min-w-0 break-all text-sm font-medium text-neutral-800">{email}</span>
      <TextAction disabled={busy} onClick={() => move("email")}>Change</TextAction>
    </div>
    {step === "code" && <p className="mt-4">{sent ? "Check your inbox for the latest eight-digit sign-in code." : "Enter the eight-digit sign-in code from your email."}</p>}
  </>;
  const account = kind => onAccount(kind, address);
  const footer = step === "email" ? <>
    <p>New to ScottOne? <TextAction disabled={busy} onClick={() => account("register")}>Create account</TextAction></p>
    <div className="flex flex-wrap justify-center gap-x-5">
      <TextAction disabled={busy} onClick={() => account("confirm")}>Confirm your account</TextAction>
      <TextAction disabled={busy} onClick={() => account("invite")}>Accept an invitation</TextAction>
    </div>
  </> : step === "password" ? <TextAction disabled={busy} onClick={() => account(staff ? "staff-recovery" : "recovery")}>{staff ? "Printing Tracker staff password help" : "Reset password"}</TextAction> : null;
  const invalid = !!error && !pending;
  const field = { disabled: busy, "aria-invalid": invalid, "aria-describedby": invalid ? "access-error" : undefined };
  return <AccessFrame title={title} description={description} footer={footer}>
    <form ref={form} noValidate aria-busy={busy} className="space-y-4" onSubmit={event => { event.preventDefault(); void run(submit); }}>
      {step === "email" ? <div className="space-y-2">
        <Label htmlFor="login-email" className="font-semibold">Email address</Label>
        <Input id="login-email" name="email" type="email" autoComplete="username" autoCapitalize="none" spellCheck={false} required
          placeholder="you@company.com" className={inputStyle} value={email} onChange={e => { setEmail(e.target.value); setError(""); }} {...field} />
      </div> : step === "code" ? <div className="space-y-2">
        <Label htmlFor="login-code" className="font-semibold">Sign-in code</Label>
        <Input id="login-code" name="code" autoFocus required inputMode="numeric" autoComplete="one-time-code" placeholder="00000000"
          className={inputStyle + " h-14 text-center font-mono text-xl tracking-[.24em] tabular-nums md:text-xl"}
          value={code} onChange={e => {
            const digits = e.target.value.replace(/[\s-]/g, "");
            if (/^\d{0,8}$/.test(digits)) { setCode(digits); setError(""); }
            else setError("Enter the eight digits from your sign-in email.");
          }} {...field} />
      </div> : !codeOnly ? <>
        <input type="hidden" name="email" autoComplete="username" value={address} />
        <PasswordInput id="login-password" name="password" autoComplete="current-password" autoFocus value={password} onChange={e => { setPassword(e.target.value); setError(""); }} {...field} />
      </> : null}
      <AccessError message={error} />
      <AccessSubmit pending={submit === pending && pendingText[pending]} disabled={busy || (submit === "send" && cooldown > 0)}>
        {submit === "email" ? "Continue" : submit === "password" ? "Sign in" : submit === "send" ? "Email me a sign-in code" : "Verify and sign in"}
      </AccessSubmit>
    </form>
    {step === "email" ? <div className="mt-2 text-center"><TextAction disabled={busy} onClick={() => move("help")}>I forgot my email</TextAction></div> :
      !staff && <div className="mt-4 text-center text-sm text-neutral-600">
        {step === "password" && !codeOnly && <>
          <div className="mb-4 flex items-center gap-3 before:h-px before:flex-1 before:bg-neutral-200 after:h-px after:flex-1 after:bg-neutral-200">Forgot your password?</div>
          <Button type="button" variant="outline" className="h-auto min-h-12 w-full whitespace-normal rounded-xl border-neutral-300 bg-white py-2 text-[15px] font-semibold text-neutral-900 hover:bg-neutral-50 hover:text-neutral-950"
            disabled={busy || cooldown > 0} onClick={() => run("send")}><Mail aria-hidden />{pending === "send" ? pendingText.send : "Email me a sign-in code"}</Button>
        </>}
        {cooldown > 0 && <p className="mt-3 tabular-nums">Request another code in {cooldown}s</p>}
        {step === "password" ? <TextAction disabled={busy} onClick={() => move("code")}>I already have a code</TextAction> :
          <div className="flex flex-wrap justify-center gap-x-5">
            {!cooldown && <TextAction disabled={busy} onClick={() => run("send")}>{pending === "send" ? pendingText.send : sent ? "Resend code" : "Email me a code"}</TextAction>}
            {!codeOnly && <TextAction disabled={busy} onClick={() => move("password")}>Use password instead</TextAction>}
          </div>}
      </div>}
  </AccessFrame>;
}
