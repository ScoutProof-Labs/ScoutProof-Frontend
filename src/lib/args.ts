import { nativeToScVal, xdr } from "@stellar/stellar-sdk";

/** Argument builders for the contracts' functions, kept pure so they can be unit-tested. */
const addr = (a: string) => nativeToScVal(a, { type: "address" });
const bytes32 = (hex: string) => {
  if (!/^[0-9a-f]{64}$/i.test(hex)) throw new Error("expected 32-byte hex");
  return xdr.ScVal.scvBytes(Buffer.from(hex, "hex"));
};
const opt = (v: xdr.ScVal | null) => v ?? xdr.ScVal.scvVoid();

export const introArgs = {
  requestIntro: (scout: string, subject: string, amount: bigint, messageHashHex: string, ttlSecs: number) => [
    addr(scout),
    addr(subject),
    nativeToScVal(amount, { type: "i128" }),
    bytes32(messageHashHex),
    nativeToScVal(BigInt(ttlSecs), { type: "u64" }),
  ],
  respond: (id: string, accept: boolean, envelopeHashHex: string | null) => [
    nativeToScVal(BigInt(id), { type: "u64" }),
    xdr.ScVal.scvBool(accept),
    opt(envelopeHashHex ? bytes32(envelopeHashHex) : null),
  ],
  cancel: (id: string) => [nativeToScVal(BigInt(id), { type: "u64" })],
  reclaimExpired: (id: string) => [nativeToScVal(BigInt(id), { type: "u64" })],
  blockScout: (subject: string, scout: string) => [addr(subject), addr(scout)],
};

export const registryArgs = {
  registerProfile: (owner: string, guardian: string | null, commitmentHex: string) => [
    addr(owner),
    opt(guardian ? addr(guardian) : null),
    bytes32(commitmentHex),
  ],
};
