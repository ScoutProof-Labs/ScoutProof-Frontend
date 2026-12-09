import { scValToNative } from "@stellar/stellar-sdk";
import { describe, expect, it } from "vitest";
import { introArgs, registryArgs } from "../src/lib/args";
import { formatAmount, parseAmount, shortAddr } from "../src/lib/format";

const G = "GBRPYHIL2CI3FNQ4BXLFMNDLFJUNPU2HY3ZMFSHONUCEOASW7QC7OX2H";
const H = "ab".repeat(32);

describe("contract argument builders", () => {
  it("request_intro matches the contract signature (address, address, i128, bytes32, u64)", () => {
    const a = introArgs.requestIntro(G, G, 12_345_678_901n, H, 86_400);
    expect(a.map((x) => x.type)).toEqual(["scvAddress", "scvAddress", "scvI128", "scvBytes", "scvU64"]);
    expect(scValToNative(a[2]!)).toBe(12_345_678_901n);
    expect(Buffer.from(scValToNative(a[3]!)).toString("hex")).toBe(H);
    expect(scValToNative(a[4]!)).toBe(86_400n);
  });

  it("respond encodes Option<BytesN<32>> as bytes or void", () => {
    expect(introArgs.respond("7", true, H)[2]!.type).toBe("scvBytes");
    expect(introArgs.respond("7", false, null)[2]!.type).toBe("scvVoid");
    expect(scValToNative(introArgs.respond("7", true, H)[0]!)).toBe(7n);
  });

  it("register_profile encodes an optional guardian", () => {
    expect(registryArgs.registerProfile(G, null, H)[1]!.type).toBe("scvVoid");
    expect(registryArgs.registerProfile(G, G, H)[1]!.type).toBe("scvAddress");
  });

  it("rejects malformed hashes", () => {
    expect(() => introArgs.respond("1", true, "xyz")).toThrow();
  });
});

describe("amount formatting", () => {
  it("formats and parses without float error", () => {
    expect(formatAmount("12345678", 7)).toBe("1.2345678");
    expect(formatAmount("10000000", 7)).toBe("1");
    expect(formatAmount(5n, 7)).toBe("0.0000005");
    expect(parseAmount("1.5", 7)).toBe(15_000_000n);
    expect(parseAmount("0.00000001", 7)).toBeNull(); // too many decimals
    expect(parseAmount("abc", 7)).toBeNull();
    expect(parseAmount(formatAmount("123456789", 7), 7)).toBe(123_456_789n);
  });
  it("shortens addresses", () => {
    expect(shortAddr(G)).toBe("GBRPY…C7OX2H".replace("C7OX2H", G.slice(-5)));
  });
});
