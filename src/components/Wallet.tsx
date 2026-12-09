"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { requestAccess, signMessage } from "@stellar/freighter-api";
import { api } from "@/lib/api";
import { shortAddr } from "@/lib/format";

interface Session {
  address: string;
  token: string;
  expiresAt: string;
}

interface WalletCtx {
  address: string | null;
  /** Connects the wallet and signs in if needed. Resolves with a usable session. */
  ensureSession: () => Promise<Session>;
  signOut: () => void;
  busy: boolean;
}

const Ctx = createContext<WalletCtx | null>(null);
const KEY = "sp:session";

export const useWallet = (): WalletCtx => {
  const c = useContext(Ctx);
  if (!c) throw new Error("useWallet outside WalletProvider");
  return c;
};

/** Freighter returns the SEP-53 signature as base64 (v4+) or a Buffer (v3). */
const toB64 = (m: string | { toString(enc: string): string }) => (typeof m === "string" ? m : m.toString("base64"));

export function WalletProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    try {
      const raw = sessionStorage.getItem(KEY);
      if (!raw) return;
      const s = JSON.parse(raw) as Session;
      if (new Date(s.expiresAt).getTime() > Date.now()) setSession(s);
    } catch {
      /* ignore corrupt storage */
    }
  }, []);

  const ensureSession = useCallback(async (): Promise<Session> => {
    if (session && new Date(session.expiresAt).getTime() > Date.now() + 30_000) return session;
    setBusy(true);
    try {
      const access = await requestAccess();
      if (access.error) throw new Error(access.error.message ?? "Wallet access denied");
      const address = access.address;
      const ch = await api<{ nonce: string; message: string }>("/v1/auth/challenge", { body: { address } });
      const signed = await signMessage(ch.message, { address });
      if (signed.error || !signed.signedMessage) throw new Error(signed.error?.message ?? "Signature refused");
      const v = await api<{ token: string; expiresAt: string }>("/v1/auth/verify", {
        body: { address, nonce: ch.nonce, signature: toB64(signed.signedMessage as string) },
      });
      const s = { address, token: v.token, expiresAt: v.expiresAt };
      sessionStorage.setItem(KEY, JSON.stringify(s));
      setSession(s);
      return s;
    } finally {
      setBusy(false);
    }
  }, [session]);

  const signOut = useCallback(() => {
    sessionStorage.removeItem(KEY);
    setSession(null);
  }, []);

  const value = useMemo(
    () => ({ address: session?.address ?? null, ensureSession, signOut, busy }),
    [session, ensureSession, signOut, busy],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function WalletButton() {
  const { address, ensureSession, signOut, busy } = useWallet();
  const [err, setErr] = useState<string | null>(null);
  if (address)
    return (
      <button className="btn btn-ghost" onClick={signOut} title="Sign out">
        {shortAddr(address)} · Sign out
      </button>
    );
  return (
    <span className="wallet">
      <button
        className="btn"
        disabled={busy}
        onClick={() => ensureSession().then(() => setErr(null), (e: Error) => setErr(e.message))}
      >
        {busy ? "Connecting…" : "Connect wallet"}
      </button>
      {err && <span className="err small" role="alert">{err}</span>}
    </span>
  );
}
