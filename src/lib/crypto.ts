/**
 * End-to-end encryption for contact envelopes. The server only ever sees ciphertext.
 * ECIES-style: ephemeral ECDH (P-256) -> HKDF-SHA256 -> AES-256-GCM.
 * Wire format: [65-byte ephemeral public key][12-byte IV][ciphertext+tag].
 */
const subtle = globalThis.crypto.subtle;
const ECDH = { name: "ECDH", namedCurve: "P-256" } as const;
const INFO = new TextEncoder().encode("scoutproof-envelope-v1");
const PUB_LEN = 65;
const IV_LEN = 12;
const bs = (u: Uint8Array) => u as unknown as BufferSource;

export interface KeyPairJwk {
  publicJwk: JsonWebKey;
  privateJwk: JsonWebKey;
}

export async function generateKeys(): Promise<KeyPairJwk> {
  const kp = await subtle.generateKey(ECDH, true, ["deriveBits"]);
  return {
    publicJwk: await subtle.exportKey("jwk", kp.publicKey),
    privateJwk: await subtle.exportKey("jwk", kp.privateKey),
  };
}

async function sharedKey(priv: CryptoKey, pub: CryptoKey): Promise<CryptoKey> {
  const bits = await subtle.deriveBits({ name: "ECDH", public: pub }, priv, 256);
  const hk = await subtle.importKey("raw", bits, "HKDF", false, ["deriveKey"]);
  return subtle.deriveKey(
    { name: "HKDF", hash: "SHA-256", salt: new Uint8Array(0), info: INFO },
    hk,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
}

export async function encryptFor(recipientPublicJwk: JsonWebKey, plaintext: string): Promise<Uint8Array> {
  const recipient = await subtle.importKey("jwk", recipientPublicJwk, ECDH, false, []);
  const eph = await subtle.generateKey(ECDH, true, ["deriveBits"]);
  const key = await sharedKey(eph.privateKey, recipient);
  const iv = globalThis.crypto.getRandomValues(new Uint8Array(IV_LEN));
  const ct = new Uint8Array(await subtle.encrypt({ name: "AES-GCM", iv: bs(iv) }, key, bs(new TextEncoder().encode(plaintext))));
  const ephRaw = new Uint8Array(await subtle.exportKey("raw", eph.publicKey));
  const out = new Uint8Array(PUB_LEN + IV_LEN + ct.length);
  out.set(ephRaw, 0);
  out.set(iv, PUB_LEN);
  out.set(ct, PUB_LEN + IV_LEN);
  return out;
}

export async function decryptWith(privateJwk: JsonWebKey, data: Uint8Array): Promise<string> {
  if (data.length < PUB_LEN + IV_LEN + 16) throw new Error("ciphertext too short");
  const priv = await subtle.importKey("jwk", privateJwk, ECDH, false, ["deriveBits"]);
  const eph = await subtle.importKey("raw", bs(data.slice(0, PUB_LEN)), ECDH, false, []);
  const key = await sharedKey(priv, eph);
  const iv = data.slice(PUB_LEN, PUB_LEN + IV_LEN);
  const pt = await subtle.decrypt({ name: "AES-GCM", iv: bs(iv) }, key, bs(data.slice(PUB_LEN + IV_LEN)));
  return new TextDecoder().decode(pt);
}

export async function sha256Hex(data: Uint8Array | string): Promise<string> {
  const bytes = typeof data === "string" ? new TextEncoder().encode(data) : data;
  return [...new Uint8Array(await subtle.digest("SHA-256", bs(bytes)))].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export const toB64 = (u: Uint8Array): string => {
  let s = "";
  for (const b of u) s += String.fromCharCode(b);
  return btoa(s);
};
export const fromB64 = (s: string): Uint8Array => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
