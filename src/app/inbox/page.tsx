"use client";

import { useCallback, useEffect, useState } from "react";
import { api } from "@/lib/api";
import type { Introduction } from "@/lib/types";
import { IntroCard } from "@/components/IntroCard";
import { useWallet } from "@/components/Wallet";

export default function Inbox() {
  const { address, ensureSession } = useWallet();
  const [token, setToken] = useState<string | null>(null);
  const [items, setItems] = useState<Introduction[] | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const load = useCallback(async () => {
    setErr(null);
    try {
      const s = await ensureSession();
      setToken(s.token);
      const r = await api<{ introductions: Introduction[] }>("/v1/me/introductions", { token: s.token });
      setItems(r.introductions);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Couldn't load your inbox");
    }
  }, [ensureSession]);

  // Load automatically once a wallet session exists; otherwise wait for an explicit click.
  useEffect(() => {
    if (address && !items) void load();
  }, [address, items, load]);

  const asPlayer = items?.filter((i) => i.role === "player") ?? [];
  const asScout = items?.filter((i) => i.role === "scout") ?? [];

  return (
    <div className="stack">
      <div className="row between">
        <div>
          <h1>Inbox</h1>
          <p className="muted">Introduction requests you sent, and requests you can answer as a player or guardian.</p>
        </div>
        <button className="btn btn-ghost" onClick={load}>Refresh</button>
      </div>

      {!address && (
        <div className="card stack">
          <p>Connect your wallet to see your introductions.</p>
          <button className="btn" onClick={load}>Connect wallet</button>
        </div>
      )}
      {err && <p className="err" role="alert">{err}</p>}

      {items && token && address && (
        <>
          {items.length === 0 && <div className="card note">Nothing here yet.</div>}
          {asPlayer.length > 0 && (
            <section className="stack">
              <h2>To answer</h2>
              {asPlayer.map((i) => <IntroCard key={i.id} intro={i} token={token} address={address} onChanged={load} />)}
            </section>
          )}
          {asScout.length > 0 && (
            <section className="stack">
              <h2>Sent by you</h2>
              {asScout.map((i) => <IntroCard key={i.id} intro={i} token={token} address={address} onChanged={load} />)}
            </section>
          )}
        </>
      )}
    </div>
  );
}
