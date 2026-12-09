import Link from "next/link";
import { KIND_LABEL, type Credential, type PlayerSummary } from "@/lib/types";
import { shortAddr } from "@/lib/format";

export function ScoreBar({ c }: { c: Credential }) {
  return (
    <div className="score" title={`${c.count} live claim${c.count === 1 ? "" : "s"}, combined weight ${c.totalWeight}`}>
      <div className="score-head">
        <span>{KIND_LABEL[c.kind]}</span>
        <span className="num">{c.weightedScore}</span>
      </div>
      <div className="bar" role="progressbar" aria-valuenow={c.weightedScore} aria-valuemin={0} aria-valuemax={100}>
        <div className="fill" style={{ width: `${c.weightedScore}%` }} />
      </div>
      <div className="muted small">
        {c.count} claim{c.count === 1 ? "" : "s"} · weight {c.totalWeight}
      </div>
    </div>
  );
}

export function PlayerCard({ p }: { p: PlayerSummary }) {
  return (
    <Link href={`/players/${p.subject}`} className="card player">
      <div className="row between">
        <strong className="mono">{shortAddr(p.subject)}</strong>
        {p.minor && <span className="chip chip-guard">Guardian-managed</span>}
      </div>
      {p.credentials.length === 0 ? (
        <p className="muted small">No verified claims yet.</p>
      ) : (
        <div className="scores">
          {p.credentials.map((c) => (
            <ScoreBar key={c.kind} c={c} />
          ))}
        </div>
      )}
    </Link>
  );
}

export function VerifiedBadge({ verified, keyId }: { verified: boolean; keyId: string | null }) {
  return verified ? (
    <span className="chip chip-ok" title="The indexer's ed25519 signature on this data was checked.">
      ✓ Signed by indexer {keyId?.slice(0, 8)}
    </span>
  ) : (
    <span className="chip chip-warn" title="Could not verify the indexer's signature on this data.">
      Unverified data
    </span>
  );
}

export function ErrorNote({ children }: { children: React.ReactNode }) {
  return (
    <div className="card note" role="alert">
      {children}
    </div>
  );
}
