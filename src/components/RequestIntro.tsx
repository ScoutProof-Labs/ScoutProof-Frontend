"use client";

import { useState } from "react";
import { api } from "@/lib/api";
import { introArgs } from "@/lib/args";
import { config } from "@/lib/config";
import { generateKeys, sha256Hex } from "@/lib/crypto";
import { formatAmount, parseAmount } from "@/lib/format";
import { invoke } from "@/lib/stellar";
import { useWallet } from "./Wallet";

export function RequestIntro({ subject, minor }: { subject: string; minor: boolean }) {
  const { ensureSession } = useWallet();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setErr(null);
    setBusy(true);
    try {
      const amount = parseAmount(String(f.get("fee")), config.tokenDecimals);
      if (amount === null || amount < config.minFee) throw new Error(`Minimum fee is ${formatAmount(config.minFee, config.tokenDecimals)} ${config.tokenSymbol}`);
      const s = await ensureSession();
      if (s.address === subject) throw new Error("You can't request an introduction to yourself.");

      // The player encrypts their contact details to this one-time key; only this browser holds the private half.
      const keys = await generateKeys();
      const body = JSON.stringify({
        v: 1,
        name: String(f.get("name")).trim(),
        club: String(f.get("club")).trim(),
        note: String(f.get("note")).trim(),
        encPub: keys.publicJwk,
      });
      const stored = await api<{ hash: string }>("/v1/intro-messages", { token: s.token, body: { body } });
      if (stored.hash !== (await sha256Hex(body))) throw new Error("Server stored a different message than the one we sent.");
      localStorage.setItem(`sp:enckey:${stored.hash}`, JSON.stringify(keys.privateJwk));

      const days = Math.min(14, Math.max(1, Number(f.get("days")) || 7));
      const hash = await invoke(
        config.introsId,
        "request_intro",
        introArgs.requestIntro(s.address, subject, amount, stored.hash, days * 86_400),
        s.address,
      );
      setDone(hash);
    } catch (x) {
      setErr(x instanceof Error ? x.message : "Something went wrong");
    } finally {
      setBusy(false);
    }
  }

  if (done)
    return (
      <div className="card stack">
        <h2 className="ok">Request sent</h2>
        <p>
          Your fee is held in escrow. If {minor ? "the player's guardian" : "the player"} declines, or doesn&apos;t answer before it
          expires, you get all of it back.
        </p>
        <p className="muted small mono">tx {done.slice(0, 16)}…</p>
        <p className="muted small">Track it in your Inbox. Your decryption key lives in this browser only.</p>
      </div>
    );

  return (
    <form className="card form" onSubmit={submit}>
      <h2>Request an introduction</h2>
      <p className="muted small">
        Nothing is revealed until {minor ? "the guardian" : "the player"} accepts. Your fee is escrowed and refunded in full
        if they decline or let it expire.
      </p>
      <label>Your name<input name="name" required maxLength={80} autoComplete="name" /></label>
      <label>Club or agency<input name="club" required maxLength={120} /></label>
      <label>Message<textarea name="note" required maxLength={600} placeholder="Why you'd like to talk, what you can offer." /></label>
      <div className="row">
        <label style={{ flex: 1 }}>
          Fee ({config.tokenSymbol})
          <input name="fee" required inputMode="decimal" defaultValue={formatAmount(config.minFee, config.tokenDecimals)} />
        </label>
        <label style={{ width: 120 }}>
          Valid (days)
          <input name="days" type="number" min={1} max={14} defaultValue={7} />
        </label>
      </div>
      {err && <p className="err small" role="alert">{err}</p>}
      <button className="btn" disabled={busy}>{busy ? "Waiting for wallet…" : "Escrow fee & send request"}</button>
    </form>
  );
}
