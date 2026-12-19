# 404Till — Private Merchant Checkout on BNB Chain

BNB Privacy Hackathon · **Privacy Pools track** ($2,500) · Built by Ghost404, Indonesia.

A cafe that accepts crypto today publishes its whole till: every customer, every
amount, every supplier payment, forever. 404Till makes checkout private with
**Privacy Pools v2**: the customer pays an invoice via `depositFor`, creating a
note blindly for the merchant. There is no public customer→merchant link. The
ASP screens deposits for compliance, rejected notes are ragequit-recoverable,
and idle till balance sweeps into ppUSDT yield shares.

## Run
```bash
npm test          # 10/10
npx serve .       # or any static server; open index.html
```
Type `invoice 25 FDUSD for kopi-001`, get the exact checkout plan: SDK steps,
live BSC contract addresses, privacy model, SHA-256 receipt commitment for the
merchant's books (selective disclosure).

## How it works
1. Merchant registers once: `session.registerKeystore()` (viewing key for note discovery).
2. App reads live asset config: `Entrypoint.assets(asset)` (min / vetting fee / relay cap).
3. Customer core operation: `session.depositFor({ tokenId, value, noteAddressHash })`.
4. ASP attests (PENDING → spendable) or rejects (→ ragequit recovery).
5. Merchant `session.discoverNotes()` matches the paid invoice.
6. Spend privately in-pool (suppliers) or `withdraw` via relayer.
7. Idle sweep: `session.yieldFor(ppUSDT).deposit`.

## Contracts (BNB Chain, chainId 56 — code verified live 20 Dec 2026)
PoolVault `0x0Eb42804BF897662aF851370eaeAdcDBEC1b97ed` ·
Entrypoint `0xca1e072236D231130059eeA6Bfceb7F4e9a1F0C3` ·
Keystore `0x6E463391c79b7e1A88eF26E0B023f9A6C9938a71` ·
ASPRegistry `0x259C0BEa1d783c202509BD3b2688d23b8AEf58B0` ·
PrivacyPoolRelay `0x01a8Fa4dbb60187aD8d3c3d08E7Fb8C14198A461` ·
RelaySwaps `0xd0395c08DD8eA7671a7A65bDca8E473e8E8260a8`

## Honest status
Dry-run demo, no funds move. The Privacy Pools v2 SDK is partner early-access
(@0xbowio); execution needs SDK access + merchant registration + funded wallet.
Deposit leg is public; the customer↔merchant link, note balance, and in-pool
transfers are shielded. See RESEARCH.md.
