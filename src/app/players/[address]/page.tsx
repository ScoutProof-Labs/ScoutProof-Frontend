import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getVerified } from "@/lib/verified";
import { formatDate, shortAddr } from "@/lib/format";
import { KIND_LABEL, type PlayerDetail } from "@/lib/types";
import { ErrorNote, ScoreBar, VerifiedBadge } from "@/components/ui";
import { RequestIntro } from "@/components/RequestIntro";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ address: string }> }): Promise<Metadata> {
  const { address } = await params;
  return { title: shortAddr(address) };
}

export default async function Player({ params }: { params: Promise<{ address: string }> }) {
  const { address } = await params;
  if (!/^G[A-Z2-7]{55}$/.test(address)) notFound();

  let r;
  try {
    r = await getVerified<PlayerDetail>(`/v1/players/${address}`);
  } catch (e) {
    if (e instanceof Error && e.message === "API 404") notFound();
    return <ErrorNote>Can&apos;t reach the indexer right now.</ErrorNote>;
  }
  const { profile, credentials, attestations } = r.data;

  return (
    <div className="stack">
      <div>
        <div className="row">
          <h1 className="mono">{shortAddr(profile.subject)}</h1>
          {profile.minor && <span className="chip chip-guard">Guardian-managed</span>}
        </div>
        <p className="muted">Registered {formatDate(profile.registeredAt)}. No personal details are public.</p>
        <VerifiedBadge verified={r.verified} keyId={r.keyId} />
      </div>

      <div className="two">
        <section className="stack">
          <h2>Credentials</h2>
          {credentials.length === 0 ? (
            <ErrorNote>No live claims. Expired, revoked or disputed claims don&apos;t count.</ErrorNote>
          ) : (
            <div className="card scores">{credentials.map((c) => <ScoreBar key={c.kind} c={c} />)}</div>
          )}

          <h2>Claim history</h2>
          <div className="card tablewrap">
            <table>
              <thead><tr><th>Type</th><th>Score</th><th>By</th><th>Issued</th><th>Status</th></tr></thead>
              <tbody>
                {attestations.map((a) => (
                  <tr key={a.id}>
                    <td>{KIND_LABEL[a.kind]}</td>
                    <td className="num">{a.score}</td>
                    <td className="mono" title={a.evidenceRoot}>{shortAddr(a.validator)}</td>
                    <td>{formatDate(a.issuedAt)}</td>
                    <td>
                      <span className={a.status === "Active" ? "chip" : "chip chip-warn"}>{a.status}</span>
                    </td>
                  </tr>
                ))}
                {attestations.length === 0 && <tr><td colSpan={5} className="muted">Nothing yet.</td></tr>}
              </tbody>
            </table>
          </div>
          <p className="muted small">Hover a validator to see the evidence hash their claim is anchored to.</p>
        </section>

        <aside>
          <RequestIntro subject={profile.subject} minor={profile.minor} />
        </aside>
      </div>
    </div>
  );
}
