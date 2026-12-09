import { createHash, createPublicKey, verify } from "node:crypto";

/**
 * Server-side fetch that checks the indexer's ed25519 response signature, so the UI can say
 * whether what it is showing is exactly what the indexer's key signed.
 * Note: this proves integrity in transit and which key spoke, not that the indexer is honest;
 * anyone can re-derive the data from chain events.
 */
const base = () => process.env.API_URL ?? process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8080";

let keyCache: { at: number; keyId: string; publicKey: string } | null = null;

async function signingKey() {
  if (keyCache && Date.now() - keyCache.at < 5 * 60_000) return keyCache;
  const r = await fetch(`${base()}/v1/signing-key`, { cache: "no-store" });
  if (!r.ok) throw new Error("signing key unavailable");
  const k = (await r.json()) as { keyId: string; publicKey: string };
  keyCache = { at: Date.now(), ...k };
  return keyCache;
}

export interface Verified<T> {
  data: T;
  verified: boolean;
  keyId: string | null;
}

export async function getVerified<T>(path: string): Promise<Verified<T>> {
  const res = await fetch(`${base()}${path}`, { cache: "no-store" });
  const body = await res.text();
  if (!res.ok) throw new Error(`API ${res.status}`);
  const sig = res.headers.get("x-scoutproof-signature");
  let verified = false;
  let keyId: string | null = res.headers.get("x-scoutproof-key");
  try {
    if (sig) {
      const k = await signingKey();
      const pub = createPublicKey({ key: Buffer.from(k.publicKey, "base64"), format: "der", type: "spki" });
      verified = keyId === k.keyId && verify(null, createHash("sha256").update(body).digest(), pub, Buffer.from(sig, "base64"));
    }
  } catch {
    verified = false;
  }
  return { data: JSON.parse(body) as T, verified, keyId };
}

export { getVerified as default };
