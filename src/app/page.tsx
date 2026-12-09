import { getVerified } from "@/lib/verified";
import { KIND_LABEL, KINDS, type PlayerSummary } from "@/lib/types";
import { ErrorNote, PlayerCard, VerifiedBadge } from "@/components/ui";

export const dynamic = "force-dynamic";

type Search = { kind?: string; minScore?: string; offset?: string };

export default async function Discover({ searchParams }: { searchParams: Promise<Search> }) {
  const sp = await searchParams;
  const kind = KINDS.find((k) => k === sp.kind);
  const minScore = Math.min(100, Math.max(0, Number(sp.minScore) || 0));
  const offset = Math.max(0, Number(sp.offset) || 0);
  const limit = 20;

  const qs = new URLSearchParams({ limit: String(limit), offset: String(offset) });
  if (kind) {
    qs.set("kind", kind);
    qs.set("minScore", String(minScore));
  }

  let result: Awaited<ReturnType<typeof getVerified<{ players: PlayerSummary[] }>>> | null = null;
  try {
    result = await getVerified<{ players: PlayerSummary[] }>(`/v1/players?${qs}`);
  } catch {
    result = null;
  }

  const next = new URLSearchParams({ ...(kind ? { kind, minScore: String(minScore) } : {}), offset: String(offset + limit) });
  const prev = new URLSearchParams({ ...(kind ? { kind, minScore: String(minScore) } : {}), offset: String(Math.max(0, offset - limit)) });

  return (
    <div className="stack">
      <section className="hero">
        <h1>Verified talent. Contact only with consent.</h1>
        <p>
          Every score below is backed by claims from staked validators. Claims can be disputed and slashed, so the
          numbers carry weight. Reaching a player needs their yes, or their guardian&apos;s.
        </p>
      </section>

      <form className="filters" method="get" action="/">
        <label>
          Credential
          <select name="kind" defaultValue={kind ?? ""}>
            <option value="">Any</option>
            {KINDS.map((k) => (
              <option key={k} value={k}>{KIND_LABEL[k]}</option>
            ))}
          </select>
        </label>
        <label>
          Minimum score
          <input name="minScore" type="number" min={0} max={100} defaultValue={minScore} />
        </label>
        <button className="btn" type="submit">Search</button>
      </form>

      {!result ? (
        <ErrorNote>Can&apos;t reach the ScoutProof indexer right now. Please try again shortly.</ErrorNote>
      ) : (
        <>
          <div className="row between">
            <span className="muted small">{result.data.players.length} shown</span>
            <VerifiedBadge verified={result.verified} keyId={result.keyId} />
          </div>
          {result.data.players.length === 0 ? (
            <ErrorNote>No players match yet.</ErrorNote>
          ) : (
            <div className="grid">
              {result.data.players.map((p) => (
                <PlayerCard key={p.subject} p={p} />
              ))}
            </div>
          )}
          <div className="row">
            {offset > 0 && <a className="btn btn-ghost" href={`/?${prev}`}>← Previous</a>}
            {result.data.players.length === limit && <a className="btn btn-ghost" href={`/?${next}`}>Next →</a>}
          </div>
        </>
      )}
    </div>
  );
}
