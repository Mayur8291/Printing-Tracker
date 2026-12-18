import { currentTicket, forgetTicket, linkRoutes, ticketVersion, subscribeToTickets } from "./accessTicket";
import { isStandalone } from "../pwa";
import {clearStudioPrivateStorage} from '../squad/features/studio/stagedReferences';
import React, { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { BrowserRouter, Navigate, useLocation, useNavigate } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createSquadClient } from "@canto/shared/squad";
import { supabase } from "../supabaseClient";
import { clearEnvironmentOverride, getRuntimeEnv } from "../runtimeEnv";
import EmailSignIn from "../components/auth/EmailSignIn";
import AccessLink from "../components/auth/AccessLink";
import { Button } from "../components/ui/button";
import { SquadContext } from "../squad/data/hooks";
import { ROLE_NAMES } from "../squad/navigation/registry";
import AccountFlow from "./AccountFlow";
import WorkspaceErrorBoundary from "./WorkspaceErrorBoundary";

const TrackerApp = lazy(() => import("../App"));
const SquadApp = lazy(() => import("../squad/SquadApp"));
const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false, refetchOnWindowFocus: false } } });
const sdk = createSquadClient(supabase);
const environment = getRuntimeEnv().env;

function SessionMessage({ title, message, retry, signOut }) {
  return <div className="grid min-h-svh place-items-center bg-background p-6"><section aria-live="polite" className="w-full max-w-md rounded-xl border bg-card p-8 text-center shadow-sm">
    <img src="/brand-logo.png" alt="Scott" className="mx-auto mb-5 size-12" />
    <h1 className="text-xl font-semibold tracking-tight">{title}</h1><p className="mt-3 text-sm text-muted-foreground">{message}</p>
    {retry || signOut ? <div className="mt-6 flex justify-center gap-2">{retry && <Button onClick={retry}>Try again</Button>}{signOut && <Button variant="outline" onClick={signOut}>Sign out</Button>}</div> : null}
  </section></div>;
}

function ApplicationBoundary() {
  const location = useLocation(); const navigate = useNavigate();
  const [state, setState] = useState({ status: "loading" });
  const [accountEmail, setAccountEmail] = useState("");
  const revision = React.useSyncExternalStore(subscribeToTickets, ticketVersion);
  const link = Object.hasOwn(linkRoutes, location.pathname) && linkRoutes[location.pathname];
  useEffect(() => {
    if (!link) forgetTicket();
    if (state.status === "squad" || state.status === "tracker") setAccountEmail("");
  }, [link, state.status]);
  const closeLink = () => { forgetTicket(); navigate("/", { replace: true }); };
  const openAccount = (kind, email) => { setAccountEmail(email); navigate("/account/" + kind); };
  const generation = useRef(0); const mounted = useRef(true); const token = useRef(null);
  const sessionEpoch = useRef(0); const pendingSession = useRef(null); const observedSession = useRef(null); const observedUser = useRef(null);
  const invalidateSessionCheck = useCallback(() => {
    ++sessionEpoch.current; ++generation.current; pendingSession.current = null;
  }, []);
  const resolveSession = useCallback(async (force = false) => {
    if (force === true) invalidateSessionCheck();
    const epoch = sessionEpoch.current;
    let session;
    try {
      const { data, error } = await supabase.auth.getSession();
      if (error) throw error;
      session = data.session;
    } catch (error) {
      if (mounted.current && epoch === sessionEpoch.current) {
        invalidateSessionCheck(); queryClient.clear(); setState({ status: "error", error });
      }
      return;
    }
    if (!mounted.current || epoch !== sessionEpoch.current) return;
    const key = session ? `${session.user.id}:${session.access_token}` : null;
    observedSession.current = key; observedUser.current = session?.user.id ?? null;
    const existing = pendingSession.current;
    if (existing?.key === key && existing.epoch === epoch) return existing.promise;
    const request = ++generation.current;
    const pending = { key, epoch, promise: null };
    // Share only an identical in-flight check, never a completed authorization result.
    // A new Auth event invalidates its epoch before any asynchronous work starts.
    pending.promise = (async () => {
      try {
        if (!session) {
          if (mounted.current && request === generation.current) {
            token.current = null; queryClient.clear(); setState({ status: "anonymous" });
          }
          return;
        }
        const verified = await supabase.auth.getUser();
        if (!mounted.current || request !== generation.current) return;
        if (verified.error || !verified.data.user) throw verified.error || new Error("Your session has expired. Sign in again.");
        const user = verified.data.user;
        if (user.id !== session.user.id) throw new Error("Your account changed. Sign in again.");
        let next;
        if (user.role === "sa_app") {
          const [identity, bootstrap] = await Promise.all([sdk.me(), sdk.bootstrap("web", "1.0.0")]).catch(async error => {
            // Only an authenticated, verified user may see their own pending status.
            // Never turn a status lookup into a substitute for business authorization.
            if (mounted.current && request === generation.current) {
              const status = await supabase.schema("canto_api").rpc("v1_self_account_status");
              if (!status.error && status.data?.state === "pending_approval") {
                throw new Error("You’re signed in. Your business account is awaiting approval. Contact your sales coordinator for help.");
              }
            }
            throw error;
          });
          if (bootstrap.api_version !== 1 || bootstrap.update_required) throw new Error("A newer application version is required. Reload the page to update your workspace.");
          if (identity.auth_id !== user.id || !Object.hasOwn(ROLE_NAMES, identity.role)) throw new Error("This account is not eligible for a Scott One workspace.");
          next = { status: "squad", identity: { ...identity, role_name: ROLE_NAMES[identity.role] }, session };
        } else if (user.role === "authenticated") {
          const membership = await supabase.from("profiles").select("id,role").eq("id", user.id).maybeSingle();
          if (membership.error) throw membership.error;
          if (!membership.data) throw new Error("This account has no active staff workspace. Contact your administrator.");
          next = { status: "tracker", session };
        } else throw new Error("This account has no active application workspace.");
        if (mounted.current && request === generation.current) {
          if (token.current !== session.access_token) queryClient.clear();
          token.current = session.access_token; setState(next);
        }
      } catch (error) {
        if (mounted.current && request === generation.current) { queryClient.clear(); setState({ status: "error", error }); }
      }
    })().finally(() => { if (pendingSession.current === pending) pendingSession.current = null; });
    pendingSession.current = pending;
    return pending.promise;
  }, [invalidateSessionCheck]);
  useEffect(() => {
    mounted.current = true; let timer;
    // Keep Auth callbacks synchronous: another Auth call inside the callback can deadlock its lock.
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "SIGNED_OUT") { void clearStudioPrivateStorage().catch(()=>{}); clearTimeout(timer); invalidateSessionCheck(); observedSession.current = null; observedUser.current = null; token.current = null; queryClient.clear(); setState({ status: "anonymous" }); return; }
      const key = session ? `${session.user.id}:${session.access_token}` : null;
      if (observedUser.current && session?.user.id !== observedUser.current) {
        void clearStudioPrivateStorage().catch(()=>{});
        queryClient.clear(); setState({ status: "loading" });
      }
      observedUser.current = session?.user.id ?? null;
      if (key !== observedSession.current || ["TOKEN_REFRESHED", "USER_UPDATED", "PASSWORD_RECOVERY"].includes(event)) {
        invalidateSessionCheck(); observedSession.current = key;
      }
      if (["INITIAL_SESSION", "TOKEN_REFRESHED", "USER_UPDATED", "PASSWORD_RECOVERY"].includes(event) || session?.access_token !== token.current) {
        clearTimeout(timer); timer = setTimeout(resolveSession, 0);
      }
    });
    void resolveSession();
    const foreground = () => { if (document.visibilityState === "visible") void resolveSession(); };
    window.addEventListener("focus", foreground); window.addEventListener("online", foreground); document.addEventListener("visibilitychange", foreground);
    return () => { mounted.current = false; invalidateSessionCheck(); clearTimeout(timer); subscription.unsubscribe(); window.removeEventListener("focus", foreground); window.removeEventListener("online", foreground); document.removeEventListener("visibilitychange", foreground); };
  }, [resolveSession, invalidateSessionCheck]);
  useEffect(() => {
    const expires = state.identity?.write_state?.expires_at;
    if (state.status !== 'squad' || state.identity.write_state?.mode !== 'test' || !expires) return;
    const delay = Math.max(0, Date.parse(expires) - Date.now());
    if (!Number.isFinite(delay)) return;
    const expiry = setTimeout(() => void resolveSession(true), Math.min(delay + 25, 2147483647));
    return () => clearTimeout(expiry);
  }, [state.identity?.write_state?.expires_at, state.identity?.write_state?.mode, state.status, resolveSession]);
  const signOut = useCallback(async () => {
    const returnToProduction = getRuntimeEnv().env === "staging";
    clearEnvironmentOverride();
    await clearStudioPrivateStorage().catch(()=>{});
    queryClient.clear(); invalidateSessionCheck(); setState({ status: "loading" });
    const { error } = await supabase.auth.signOut({ scope: "local" });
    if (returnToProduction) {
      window.location.assign(isStandalone() ? "/squad/home" : "/");
      return;
    }
    if (error) setState({ status: "error", error });
    else { token.current = null; setState({ status: "anonymous" }); navigate(isStandalone() ? "/squad/home" : "/", { replace: true }); }
  }, [navigate, invalidateSessionCheck]);
  const value = useMemo(() => {
    if (state.status !== "squad") return null;
    const identity = state.identity;
    const writeState = identity.write_state ?? { mode: "mirror", allowed: false };
    return { sdk, identity, environment, canWrite: writeState.allowed === true, writeState,
      scope: JSON.stringify([environment, identity.auth_id, identity.role, identity.version, identity.capabilities, writeState]),
      onAuthorizationError: () => resolveSession(true), refreshIdentity: () => resolveSession(true), onSignOut: signOut, supabase };
  }, [state, resolveSession, signOut]);
  if (state.status === "loading") return <SessionMessage title="Opening your workspace" message="Checking your session and access…" />;
  if (state.status === "error") return <SessionMessage title={navigator.onLine === false ? "You're offline" : "Your workspace is unavailable"} message={navigator.onLine === false ? "Check your connection. Your workspace reopens when you're back online." : state.error?.message || "Please sign in again or contact your administrator."} retry={resolveSession} signOut={signOut} />;
  if (link) return <AccessLink key={location.pathname + revision} mode={link} ticket={currentTicket(location.pathname)}
    sdk={sdk} auth={supabase.auth} activeSession={state.status !== "anonymous"} onClose={closeLink} />;
  if (state.status === "anonymous") {
    if (location.pathname === "/account/staff-recovery") return <Suspense fallback={<SessionMessage title="Opening account help" />}><TrackerApp staffRecoveryEmail={accountEmail} onExitRecovery={email => { setAccountEmail(email); navigate("/", { replace: true }); }} /></Suspense>;
    if (location.pathname.startsWith("/account/")) return <AccountFlow initialEmail={accountEmail} key={location.pathname} sdk={sdk} kind={location.pathname.split("/")[2]} onBack={() => navigate("/")} />;
    return <EmailSignIn initialEmail={accountEmail} sdk={sdk} auth={supabase.auth} onAccount={openAccount} />;
  }
  if (state.status === "tracker") return <Suspense fallback={<SessionMessage title="Opening your dashboard" />}><TrackerApp /></Suspense>;
  if (!location.pathname.startsWith("/squad/")) return <Navigate to="/squad/home" replace />;
  return <SquadContext.Provider value={value}><Suspense fallback={<SessionMessage title="Opening your workspace" />}><SquadApp key={value.scope} /></Suspense></SquadContext.Provider>;
}

export default function AppRoot() {
  return <WorkspaceErrorBoundary><QueryClientProvider client={queryClient}><BrowserRouter><ApplicationBoundary /></BrowserRouter></QueryClientProvider></WorkspaceErrorBoundary>;
}
