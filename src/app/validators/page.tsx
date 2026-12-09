import type { Metadata } from "next";
import { getVerified } from "@/lib/verified";
import { formatAmount, shortAddr } from "@/lib/format";
import { config } from "@/lib/config";
import type { ValidatorRow } from "@/lib/types";
import { ErrorNote, VerifiedBadge } from "@/components/ui";

export const metadata: Metadata = { title: "Validators" };
export const dynamic = "force-dynamic";

export default async function Validators() {
  let r;
  try {
    r = await getVerified<{ validators: ValidatorRow[] }>("/v1/validators");
  } catch {
    return <ErrorNote>Can&apos;t reach the indexer right now.</ErrorNote>;
  }
  return (
    <div className="stack">
      <div>
        <h1>Validators</h1>
        <p className="muted">
          Coaches, academies and testers who stake to vouch for players. Weight grows with stake and shrinks by a
          third for each dispute that was upheld against them.
        </p>
        <VerifiedBadge verified={r.verified} keyId={r.keyId} />
      </div>
      <div className="card tablewrap">
        <table>
          <thead>
            <tr><th>Validator</th><th>Stake</th><th>Weight</th><th>Claims</th><th>Upheld disputes</th><th>Status</th></tr>
          </thead>
          <tbody>
            {r.data.validators.map((v) => (
              <tr key={v.address}>
                <td className="mono">{shortAddr(v.address)}</td>
                <td className="num">{formatAmount(v.stake, config.tokenDecimals)} {config.tokenSymbol}</td>
                <td className="num">{(v.weight / 100).toFixed(2)}×</td>
                <td className="num">{v.attested}</td>
                <td className="num">{v.upheldDisputes}</td>
                <td>{v.active ? <span className="chip">Active</span> : <span className="chip chip-warn">Inactive</span>}</td>
              </tr>
            ))}
            {r.data.validators.length === 0 && <tr><td colSpan={6} className="muted">No validators yet.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}
