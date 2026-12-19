// 404Till — private merchant checkout on Privacy Pools v2 (BNB Chain).
// Dry-run plan builder: no wallet, no broadcast, no funds move.
// SDK surface mirrors docs.privacypools.com (PoolSession / depositFor /
// discoverNotes / prepareTransfer / withdraw / yieldFor). The v2 SDK
// (@privacy-pools-v2/sdk) is partner early-access, so execution is gated
// on SDK access + a funded wallet; this module builds the exact plan.

export const CHAIN_ID = 56;
export const NATIVE_BNB = "0xeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeee";

export const CONTRACTS = {
  PoolVault: "0x0Eb42804BF897662aF851370eaeAdcDBEC1b97ed",
  Entrypoint: "0xca1e072236D231130059eeA6Bfceb7F4e9a1F0C3",
  Keystore: "0x6E463391c79b7e1A88eF26E0B023f9A6C9938a71",
  ASPRegistry: "0x259C0BEa1d783c202509BD3b2688d23b8AEf58B0",
  AccessRouter: "0x40a6bC296D87f71Ab31Ca3Bfb50513441fBD5160",
  PrivacyPoolRelay: "0x01a8Fa4dbb60187aD8d3c3d08E7Fb8C14198A461",
  RelaySwaps: "0xd0395c08DD8eA7671a7A65bDca8E473e8E8260a8",
};

// Assets configured on BNB Chain per docs (read live config before quoting:
// Entrypoint.assets(asset) gives min amount, vetting fee, max relay fee).
export const ASSETS = {
  BNB: { symbol: "BNB", decimals: 18, tokenId: NATIVE_BNB, kind: "native" },
  FDUSD: { symbol: "FDUSD", decimals: 18, tokenId: null, kind: "erc20", note: "resolve tokenId from Entrypoint asset config" },
  ppUSDT: { symbol: "ppUSDT", decimals: 18, tokenId: null, kind: "yield-share", note: "yield share; sweep idle till balance via yieldFor" },
};

export const LIMITS = { maxInvoiceUsd: 500, yieldSweepThresholdUsd: 50 };

const HASH_RE = /^0x[0-9a-fA-F]{64}$/;
const ADDR_RE = /^0x[0-9a-fA-F]{40}$/;

export function toBaseUnits(amount, decimals = 18) {
  const s = String(amount).trim();
  if (!/^\d+(\.\d+)?$/.test(s)) throw new Error("invalid amount");
  const [whole, frac = ""] = s.split(".");
  if (frac.length > decimals) throw new Error("too many decimals");
  return (BigInt(whole) * 10n ** BigInt(decimals) + BigInt(frac.padEnd(decimals, "0") || "0")).toString();
}

// "invoice 25 FDUSD for kopi-001" / "charge 0.05 BNB meja-7"
export function parseInvoice(text) {
  const m = String(text).trim().match(/^(?:invoice|charge|bill)\s+(\d+(?:\.\d+)?)\s+(BNB|FDUSD|ppUSDT)\s+(?:for\s+)?([\w-]{1,40})$/i);
  if (!m) throw new Error("format: invoice <amount> <BNB|FDUSD> for <invoice-id>");
  const asset = ASSETS[m[2].toUpperCase() === "PPUSDT" ? "ppUSDT" : m[2].toUpperCase()];
  return { amount: m[1], asset: asset.symbol, invoiceId: m[3] };
}

export function buildCheckoutPlan({ amount, asset = "FDUSD", invoiceId, merchantNoteAddressHash, merchantAddress } = {}) {
  const a = ASSETS[asset];
  if (!a) throw new Error(`unsupported asset ${asset}`);
  if (!invoiceId || !/^[\w-]{1,40}$/.test(invoiceId)) throw new Error("invalid invoiceId");
  const value = toBaseUnits(amount, a.decimals);
  if (BigInt(value) === 0n) throw new Error("amount must be > 0");
  if (merchantNoteAddressHash && !HASH_RE.test(merchantNoteAddressHash)) throw new Error("merchantNoteAddressHash must be 0x + 64 hex (blind recipient id)");
  if (merchantAddress && !ADDR_RE.test(merchantAddress)) throw new Error("invalid merchantAddress");
  const usdApprox = a.symbol === "BNB" ? null : Number(amount);
  const warnings = [];
  if (usdApprox !== null && usdApprox > LIMITS.maxInvoiceUsd) warnings.push(`invoice above $${LIMITS.maxInvoiceUsd} till cap — split or raise cap deliberately`);
  if (!merchantNoteAddressHash) warnings.push("no merchant noteAddressHash yet — merchant must register keystore + publish blind recipient id first");
  return {
    product: "404Till", chainId: CHAIN_ID, invoiceId, asset: a.symbol, amount: String(amount), valueBaseUnits: value,
    contracts: CONTRACTS, warnings, dryRun: true,
    steps: [
      { step: 1, actor: "merchant (once)", sdk: "session.registerKeystore()", why: "keystore membership required before spending/recovering notes; derives viewing key for note discovery" },
      { step: 2, actor: "app", sdk: "Entrypoint.assets(asset)", why: "read live min amount / vetting fee / max relay fee before quoting the customer" },
      { step: 3, actor: "customer", sdk: `session.depositFor({ tokenId: ${a.tokenId ?? "<FDUSD tokenId from config>"}, value: ${value}n, noteAddressHash: merchantNoteAddressHash })`, why: "core operation: customer funds enter PoolVault, note is created blindly for the merchant — no public customer->merchant link" },
      { step: 4, actor: "ASP", sdk: "attestation (automatic)", why: "ASP screens the deposit; attested notes become spendable, rejected notes stay ragequit-recoverable by the depositor" },
      { step: 5, actor: "merchant", sdk: "session.discoverNotes()", why: "merchant viewing key finds the paid invoice note; match invoiceId off-chain via receipt commitment" },
      { step: 6, actor: "merchant", sdk: "session.prepareTransfer(...) / session.withdraw({ recipientAddress })", why: "spend privately inside the pool (pay supplier) or exit to a public address via relayer" },
      { step: 7, actor: "merchant (idle sweep)", sdk: "session.yieldFor(ppUSDT).deposit", why: `idle till balance above $${LIMITS.yieldSweepThresholdUsd} earns as ppUSDT yield shares instead of sitting public` },
    ],
    privacy: {
      public: ["deposit leg into Entrypoint/PoolVault (amount + asset)", "ASP attestation status"],
      shielded: ["customer<->merchant link", "merchant note balance", "in-pool transfers to suppliers"],
      compliance: "ASP screening + ragequit recovery; selective-disclosure receipt for the merchant's books",
    },
  };
}

// Note lifecycle state machine (docs: PENDING -> attested/spendable, or REJECTED -> ragequit)
export const NOTE_STATES = ["PENDING", "ATTESTED", "SPENDABLE", "SPENT", "REJECTED", "RAGEQUIT"];
const TRANSITIONS = { PENDING: ["ATTESTED", "REJECTED"], ATTESTED: ["SPENDABLE"], SPENDABLE: ["SPENT"], REJECTED: ["RAGEQUIT"], SPENT: [], RAGEQUIT: [] };
export function transitionNote(state, next) {
  if (!NOTE_STATES.includes(state)) throw new Error(`unknown state ${state}`);
  if (!TRANSITIONS[state].includes(next)) throw new Error(`illegal transition ${state} -> ${next}`);
  return next;
}

export async function receiptCommitment({ invoiceId, amount, asset, merchantNoteAddressHash }) {
  const payload = `404till:${invoiceId}:${amount}:${asset}:${merchantNoteAddressHash ?? "unregistered"}`;
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(payload));
  return "0x" + [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
