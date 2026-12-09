"use client";

import { useCallback, useEffect, useState } from "react";
import { api, ApiError } from "@/lib/api";
import { introArgs } from "@/lib/args";
import { config } from "@/lib/config";
import { decryptWith, encryptFor, fromB64, sha256Hex, toB64 } from "@/lib/crypto";
import { formatAmount, formatDate, shortAddr } from "@/lib/format";
import { invoke } from "@/lib/stellar";
import type { Introduction } from "@/lib/types";

interface Message {
  name: string;
  club: string;
  note: string;
  encPub: JsonWebKey;
}

const pendingKey = (id: string) => `sp:pending-envelope:${id}`;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Upload the encrypted bundle once the indexer has seen the acceptance (retrying while it catches up). */
async function uploadEnvelope(id: string, token: string, cipherB64: string): Promise<void> {
  for (let i = 0; i < 24; i++) {
    try {
      await api(`/v1/introductions/${id}/envelope`, { method: "PUT", token, body: { ciphertext: cipherB64 } });
      localStorage.removeItem(pendingKey(id));
      return;
    } catch (e) {
      if (!(e instanceof ApiError && e.status === 409)) throw e;
      await sleep(5000);
    }
  }
  throw new Error("The network hasn't confirmed yet. Use “Retry upload” in a minute.");
}

export function IntroCard({
  intro, token, address, onChanged,
}: { intro: Introduction; token: string; address: string; onChanged: () => void }) {
  const [msg, setMsg] = useState<Message | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [revealed, setRevealed] = useState<string | null>(null);
  const [contact, setContact] = useState("");
  const [hasPendingUpload, setHasPendingUpload] = useState(false);

  const expired = new Date(intro.expiresAt).getTime() <= Date.now();
  const isPlayer = intro.role === "player";

  useEffect(() => {
    setHasPendingUpload(typeof localStorage !== "undefined" && !!localStorage.getItem(pendingKey(intro.id)));
    api<{ body: string }>(`/v1/introductions/${intro.id}/message`, { token })
      .then((r) => setMsg(JSON.parse(r.body) as Message))
      .catch(() => setMsg(null));
  }, [intro.id, token]);

  const run = useCallback(
    async (label: string, fn: () => Promise<void>) => {
      setErr(null);
      setBusy(label);
      try {
        await fn();
        onChanged();
      } catch (e) {
        setErr(e instanceof Error ? e.message : "Something went wrong");
      } finally {
        setBusy(null);
      }
    },
    [onChanged],
  );

  const accept = () =>
    run("accept", async () => {
      if (!msg) throw new Error("Couldn't load the scout's message or encryption key.");
      if (!contact.trim()) throw new Error("Add the contact details you want to share.");
      const cipher = await encryptFor(msg.encPub, JSON.stringify({ contact: contact.trim(), sharedAt: new Date().toISOString() }));
      const hash = await sha256Hex(cipher);
      await invoke(config.introsId, "respond", introArgs.respond(intro.id, true, hash), address);
      // Keep the ciphertext: its hash is now committed on-chain, so it can't be regenerated.
      localStorage.setItem(pendingKey(intro.id), toB64(cipher));
      setHasPendingUpload(true);
      await uploadEnvelope(intro.id, token, toB64(cipher));
      setHasPendingUpload(false);
    });

  const retryUpload = () =>
    run("upload", async () => {
      const c = localStorage.getItem(pendingKey(intro.id));
      if (!c) throw new Error("No saved bundle in this browser.");
      await uploadEnvelope(intro.id, token, c);
      setHasPendingUpload(false);
    });

  const decline = () => run("decline", async () => void (await invoke(config.introsId, "respond", introArgs.respond(intro.id, false, null), address)));
  const block = () => run("block", async () => void (await invoke(config.introsId, "block_scout", introArgs.blockScout(intro.subject, intro.scout), address)));
  const cancel = () => run("cancel", async () => void (await invoke(config.introsId, "cancel", introArgs.cancel(intro.id), address)));
  const reclaim = () => run("reclaim", async () => void (await invoke(config.introsId, "reclaim_expired", introArgs.reclaimExpired(intro.id), address)));

  const reveal = () =>
    run("reveal", async () => {
      const raw = localStorage.getItem(`sp:enckey:${intro.messageHash}`);
      if (!raw) throw new Error("The decryption key isn't in this browser (it was created in the browser that sent the request).");
      const r = await api<{ ciphertext: string }>(`/v1/introductions/${intro.id}/envelope`, { token });
      const plain = JSON.parse(await decryptWith(JSON.parse(raw) as JsonWebKey, fromB64(r.ciphertext))) as { contact: string };
      setRevealed(plain.contact);
    });

  const pending = intro.status === "Pending";
  return (
    <article className="card stack">
      <div className="row between">
        <strong>{isPlayer ? `Request for ${shortAddr(intro.subject)}` : `Your request to ${shortAddr(intro.subject)}`}</strong>
        <span className={intro.status === "Accepted" ? "chip" : "chip chip-warn"}>{intro.status}</span>
      </div>
      <p className="muted small">
        {formatAmount(intro.amount, config.tokenDecimals)} {config.tokenSymbol} escrowed · sent {formatDate(intro.createdAt)}
        {pending && ` · ${expired ? "expired" : `expires ${formatDate(intro.expiresAt)}`}`}
      </p>

      {msg && (
        <blockquote style={{ margin: 0 }}>
          <strong>{msg.name}</strong>, {msg.club}
          <p style={{ margin: ".3rem 0 0" }}>{msg.note}</p>
        </blockquote>
      )}

      {isPlayer && pending && !expired && (
        <div className="stack">
          <label>
            Contact details to share if you accept
            <textarea value={contact} onChange={(e) => setContact(e.target.value)} placeholder="Phone, WhatsApp, email…" />
          </label>
          <p className="muted small">Encrypted in your browser to the scout. We never see it. Accepting releases the fee to you.</p>
          <div className="row">
            <button className="btn" disabled={!!busy} onClick={accept}>{busy === "accept" ? "Working…" : "Accept & share"}</button>
            <button className="btn btn-ghost" disabled={!!busy} onClick={decline}>Decline (scout is refunded)</button>
            <button className="btn btn-danger" disabled={!!busy} onClick={block}>Block this scout</button>
          </div>
        </div>
      )}

      {isPlayer && intro.status === "Accepted" && !intro.envelopeUploaded && (
        <div className="row">
          <span className="muted small">Accepted. Your encrypted details haven&apos;t been delivered yet.</span>
          {hasPendingUpload && <button className="btn" disabled={!!busy} onClick={retryUpload}>Retry upload</button>}
        </div>
      )}
      {isPlayer && intro.status === "Accepted" && intro.envelopeUploaded && <p className="ok small">Delivered, encrypted, to the scout.</p>}

      {!isPlayer && pending && !expired && <button className="btn btn-ghost" disabled={!!busy} onClick={cancel}>Cancel & refund</button>}
      {!isPlayer && pending && expired && <button className="btn" disabled={!!busy} onClick={reclaim}>Reclaim fee</button>}
      {!isPlayer && intro.status === "Accepted" && !intro.envelopeUploaded && <p className="muted small">Accepted. Waiting for their contact details…</p>}
      {!isPlayer && intro.status === "Accepted" && intro.envelopeUploaded && !revealed && (
        <button className="btn" disabled={!!busy} onClick={reveal}>Reveal contact details</button>
      )}
      {revealed && <div className="secret">{revealed}</div>}

      {err && <p className="err small" role="alert">{err}</p>}
    </article>
  );
}
