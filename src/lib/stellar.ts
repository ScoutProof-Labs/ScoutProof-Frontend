import { BASE_FEE, Contract, rpc, TransactionBuilder, type xdr } from "@stellar/stellar-sdk";
import { signTransaction } from "@stellar/freighter-api";
import { config } from "./config";

/** Build, simulate, sign with the user's wallet, submit, and wait. Returns the tx hash. */
export async function invoke(contractId: string, method: string, args: xdr.ScVal[], source: string): Promise<string> {
  if (!contractId) throw new Error("Contract id is not configured (see .env.example).");
  const server = new rpc.Server(config.rpcUrl, { allowHttp: config.rpcUrl.startsWith("http://") });
  const account = await server.getAccount(source);
  const tx = new TransactionBuilder(account, { fee: BASE_FEE, networkPassphrase: config.passphrase })
    .addOperation(new Contract(contractId).call(method, ...args))
    .setTimeout(120)
    .build();

  const prepared = await server.prepareTransaction(tx); // simulates; throws with the contract error on failure
  const signed = await signTransaction(prepared.toXDR(), { networkPassphrase: config.passphrase, address: source });
  if (signed.error) throw new Error(signed.error.message ?? "Wallet refused to sign");

  const sent = await server.sendTransaction(TransactionBuilder.fromXDR(signed.signedTxXdr, config.passphrase));
  if (sent.status === "ERROR") throw new Error("Network rejected the transaction");

  for (let i = 0; i < 30; i++) {
    const r = await server.getTransaction(sent.hash);
    if (r.status === rpc.Api.GetTransactionStatus.SUCCESS) return sent.hash;
    if (r.status === rpc.Api.GetTransactionStatus.FAILED) throw new Error("Transaction failed on-chain");
    await new Promise((res) => setTimeout(res, 1000));
  }
  throw new Error("Timed out waiting for confirmation");
}
