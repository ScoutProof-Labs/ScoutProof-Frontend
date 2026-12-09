# ScoutProof Frontend

Next.js 16 (App Router, React 19) client for [ScoutProof](../scoutproof-backend). Mobile-first, light/dark, installable
(web manifest).

## Pages

| Route | What |
|---|---|
| `/` | Discover: filter by credential type and minimum score. Server-rendered. |
| `/players/[address]` | Weighted credentials, claim history with status, and the introduction request form |
| `/validators` | Stake, weight, claim counts, upheld disputes |
| `/inbox` | Requests you sent and requests you can answer (as the player or their guardian) |
| `/register` | Create a profile: only a salted hash of the form goes on-chain |

## How the consent flow works

1. **Scout** writes a message. The browser creates a one-time ECDH key pair, posts the message (with the public key)
   to the backend, and calls `request_intro` with its SHA-256. The fee is escrowed on-chain. The private key stays in
   that browser's `localStorage`.
2. **Player or guardian** reads the message in the Inbox and either declines (scout refunded) or accepts: contact
   details are encrypted in the browser to the scout's key (ECDH P-256, HKDF, AES-256-GCM), the ciphertext's hash is
   committed on-chain via `respond`, and the ciphertext is uploaded. The backend checks the hash.
3. **Scout** clicks *Reveal* and the browser decrypts. The server never sees plaintext.

Discover and detail pages are fetched server-side and the indexer's ed25519 response signature is checked. A badge shows the
result. This proves the data wasn't altered and which key signed it; it doesn't prove the indexer is honest (anyone can
rebuild the data from chain events).

## Run

```bash
cp .env.example .env.local     # contract ids, API urls
npm i
npm run dev
npm test                       # crypto, argument encoding, formatting
npm run build
```

Wallet: [Freighter](https://www.freighter.app/). Login uses SEP-53 message signing.

## Not done yet / known limits

- **Not exercised against a live network.** The pages, the backend integration and the encryption are tested; the
  wallet and transaction signing (`src/lib/stellar.ts`) need deployed contracts and a Freighter session to verify.
- **Minors can't register in the UI.** The contract needs both the child's and the guardian's signatures; a two-party
  signing flow (auth entries) is the next feature. Guardians can already answer requests in the Inbox.
- **Validators have no UI for issuing claims** (only a read-only list). Use the contract CLI for now.
- **The scout's decryption key lives in one browser.** Clearing storage loses it. A passphrase-wrapped backup is planned.
- **Installable, but not offline-capable.** There is no service worker or upload queue yet.
- Wallet support is Freighter only (classic `G...` keys).
