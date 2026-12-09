"use client";

import { useState } from "react";
import { registryArgs } from "@/lib/args";
import { config } from "@/lib/config";
import { sha256Hex } from "@/lib/crypto";
import { invoke } from "@/lib/stellar";
import { useWallet } from "@/components/Wallet";

export default function Register() {
  const { ensureSession } = useWallet();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [done, setDone] = useState<{ tx: string; doc: string } | null>(null);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setErr(null);
    setBusy(true);
    try {
      const s = await ensureSession();
      // The profile document stays with you. Only its salted hash goes on-chain, so it can be erased later.
      const salt = crypto.getRandomValues(new Uint8Array(16));
      const doc = JSON.stringify({
        v: 1,
        name: String(f.get("name")).trim(),
        position: String(f.get("position")).trim(),
        notes: String(f.get("notes")).trim(),
        salt: [...salt].map((b) => b.toString(16).padStart(2, "0")).join(""),
      });
      const commitment = await sha256Hex(doc);
      const tx = await invoke(config.registryId, "register_profile", registryArgs.registerProfile(s.address, null, commitment), s.address);
      localStorage.setItem(`sp:profile:${s.address}`, doc);
      setDone({ tx, doc });
    } catch (x) {
      setErr(x instanceof Error ? x.message : "Something went wrong");
    } finally {
      setBusy(false);
    }
  }

  if (done) {
    const href = `data:application/json;charset=utf-8,${encodeURIComponent(done.doc)}`;
    return (
      <div className="card stack" style={{ maxWidth: 560 }}>
        <h1 className="ok">You&apos;re registered</h1>
        <p>Validators can now vouch for you. Keep a copy of your profile file. It&apos;s the only place your details live.</p>
        <a className="btn" href={href} download="scoutproof-profile.json">Download profile file</a>
        <p className="muted small mono">tx {done.tx.slice(0, 16)}…</p>
      </div>
    );
  }

  return (
    <form className="card form" style={{ maxWidth: 560 }} onSubmit={submit}>
      <h1>Create your profile</h1>
      <p className="muted">
        Nothing personal goes on-chain, only a salted fingerprint of this form. Scouts see your verified claims, not your
        name, and can&apos;t contact you without your say-so.
      </p>
      <label>Name<input name="name" required maxLength={80} autoComplete="name" /></label>
      <label>Position<input name="position" required maxLength={40} /></label>
      <label>About you<textarea name="notes" maxLength={600} /></label>
      <p className="muted small">
        Under 18? Registration for minors needs the guardian to co-sign and isn&apos;t in this form yet. The contract supports
        it, so please use the CLI flow in the contracts README for now.
      </p>
      {err && <p className="err small" role="alert">{err}</p>}
      <button className="btn" disabled={busy}>{busy ? "Waiting for wallet…" : "Register"}</button>
    </form>
  );
}
