# Privacy Pools v2 — research (verified 20 Dec 2026)

Track: BNB Privacy Hackathon, Privacy Pools — Private Payments, Swaps, and Yield, $2,500.
Ideas listed: wallets, payroll, merchant checkout, remittances, treasury, agent payments.
404Till picks **merchant checkout** (404Swap = NEAR payroll, 404Agent = Hinkal agent payments — distinct).

## Protocol / SDK (docs.privacypools.com)
- v2 SDK `@privacy-pools-v2/sdk` is **not yet publicly available** — partner early access via
  v2-monorepo workspace dependency; request access via X @0xbowio. (Quickstart)
- Runtime object `PoolSession` (built by `PoolSessionBuilder`): `deposit`, `prepareDeposit`,
  `depositFor` (blind recipient via `noteAddressHash` or `discoveryData`), `discoverNotes`,
  `prepareTransfer`/`relayTransfer`, `prepareWithdraw`/`relayWithdraw`/`withdraw`,
  `prepareSwapAndDeposit`, `yieldFor(token)` namespaces, `registerKeystore()`.
- Keys derived from one EIP-712 signature (3 private + 1 public viewing key).
- Deposit: funds -> Entrypoint -> PoolVault, encrypted ASP opening registered in ASPRegistry.
  Note starts PENDING, ASP attestation makes it spendable, REJECTED notes recover via ragequit.
  Register keystore before spending (deposit-first unregistered note can't be spent/recovered
  until owner registers).
- Native asset placeholder `0xeeee…eeee`. Min amount / vetting fee / max relay fee per asset
  on Entrypoint — read `Entrypoint.assets(asset)` live before quoting.
- Yield: ppUSDC/ppUSDT shares (Aave-backed on ETH; ppUSDT on BNB).

## BNB Chain deployment (chainId 56, production since 2026-09-01)
Assets: BNB, FDUSD, ppUSDT yield share; swaps supported. Deterministic core addresses
(same as Ethereum mainnet + Citrea):
- PoolVault 0x0Eb42804BF897662aF851370eaeAdcDBEC1b97ed
- Entrypoint 0xca1e072236D231130059eeA6Bfceb7F4e9a1F0C3
- Keystore 0x6E463391c79b7e1A88eF26E0B023f9A6C9938a71
- ASPRegistry 0x259C0BEa1d783c202509BD3b2688d23b8AEf58B0
- AccessRouter 0x40a6bC296D87f71Ab31Ca3Bfb50513441fBD5160
- PrivacyPoolRelay 0x01a8Fa4dbb60187aD8d3c3d08E7Fb8C14198A461
- RelaySwaps 0xd0395c08DD8eA7671a7A65bDca8E473e8E8260a8
Production ASP https://api-v2.0xbow.io + multi-chain relayer (read /v1/details at runtime).

## Live verification (20 Dec 2026, BSC RPC eth_getCode, read-only)
PoolVault/Entrypoint/Keystore/ASPRegistry: 141-byte proxy code present.
PrivacyPoolRelay: 6,697 bytes. RelaySwaps: 17,152 bytes. All deployed on BSC.

## Honest gates
- Demo is dry-run plan builder; no wallet/broadcast/spend.
- Real execution needs: v2 SDK early access (@0xbowio), merchant keystore registration
  (2 txs), funded customer wallet, ASP attestation wait.
- Deposit leg (amount/asset into pool) is public; customer<->merchant link + note
  balance + in-pool transfers are shielded. ASP screening = compliance story.
