export const KINDS = ["Identity", "ClubMembership", "MatchPerformance", "PhysicalTest", "Conduct"] as const;
export type Kind = (typeof KINDS)[number];

export const KIND_LABEL: Record<Kind, string> = {
  Identity: "Identity",
  ClubMembership: "Club membership",
  MatchPerformance: "Match performance",
  PhysicalTest: "Physical test",
  Conduct: "Conduct",
};

export interface Credential {
  kind: Kind;
  count: number;
  totalWeight: number;
  weightedScore: number;
}

export interface PlayerSummary {
  subject: string;
  minor: boolean;
  registeredAt: string;
  credentials: Credential[];
}

export interface Attestation {
  id: string;
  kind: Kind;
  validator: string;
  score: number;
  evidenceRoot: string;
  issuedAt: string;
  expiresAt: string | null;
  status: "Active" | "Revoked" | "Disputed" | "Slashed";
}

export interface PlayerDetail {
  profile: { subject: string; minor: boolean; commitment: string; registeredAt: string };
  credentials: Credential[];
  attestations: Attestation[];
}

export interface ValidatorRow {
  address: string;
  stake: string;
  active: boolean;
  attested: number;
  upheldDisputes: number;
  weight: number;
}

export interface Introduction {
  id: string;
  subject: string;
  scout: string;
  amount: string;
  messageHash: string;
  status: "Pending" | "Accepted" | "Declined" | "Cancelled" | "Expired";
  expiresAt: string;
  createdAt: string;
  envelope: string | null;
  role: "scout" | "player";
  envelopeUploaded: boolean;
}
