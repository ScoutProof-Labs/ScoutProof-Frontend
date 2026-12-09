import { describe, expect, it } from "vitest";
import { decryptWith, encryptFor, fromB64, generateKeys, sha256Hex, toB64 } from "../src/lib/crypto";

describe("envelope encryption", () => {
  it("round-trips a contact bundle for the intended scout", async () => {
    const scout = await generateKeys();
    const secret = JSON.stringify({ phone: "+234 800 000 0000", email: "p@example.com" });
    const blob = await encryptFor(scout.publicJwk, secret);
    expect(await decryptWith(scout.privateJwk, blob)).toBe(secret);
  });

  it("is randomised: the same plaintext never encrypts to the same bytes", async () => {
    const k = await generateKeys();
    const [a, b] = [await encryptFor(k.publicJwk, "x"), await encryptFor(k.publicJwk, "x")];
    expect(toB64(a)).not.toBe(toB64(b));
  });

  it("cannot be opened by anyone else", async () => {
    const [scout, other] = [await generateKeys(), await generateKeys()];
    const blob = await encryptFor(scout.publicJwk, "secret");
    await expect(decryptWith(other.privateJwk, blob)).rejects.toThrow();
  });

  it("detects tampering and truncation", async () => {
    const k = await generateKeys();
    const blob = await encryptFor(k.publicJwk, "secret");
    const bad = blob.slice();
    bad[bad.length - 1] = bad[bad.length - 1]! ^ 1;
    await expect(decryptWith(k.privateJwk, bad)).rejects.toThrow();
    await expect(decryptWith(k.privateJwk, blob.slice(0, 40))).rejects.toThrow("too short");
  });

  it("hashes like sha256 (matches the on-chain commitment the backend checks)", async () => {
    expect(await sha256Hex("abc")).toBe("ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
    const blob = new Uint8Array([1, 2, 3]);
    expect(fromB64(toB64(blob))).toEqual(blob);
  });
});
