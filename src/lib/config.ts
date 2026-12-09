// NEXT_PUBLIC_* values are inlined at build time, so each must be referenced literally.
export const config = {
  apiUrl: process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8080",
  rpcUrl: process.env.NEXT_PUBLIC_RPC_URL ?? "https://soroban-testnet.stellar.org",
  passphrase: process.env.NEXT_PUBLIC_NETWORK_PASSPHRASE ?? "Test SDF Network ; September 2015",
  registryId: process.env.NEXT_PUBLIC_REGISTRY_CONTRACT_ID ?? "",
  introsId: process.env.NEXT_PUBLIC_INTRODUCTIONS_CONTRACT_ID ?? "",
  tokenSymbol: process.env.NEXT_PUBLIC_TOKEN_SYMBOL ?? "XLM",
  tokenDecimals: Number(process.env.NEXT_PUBLIC_TOKEN_DECIMALS ?? "7"),
  minFee: BigInt(process.env.NEXT_PUBLIC_MIN_FEE ?? "10000000"),
};
