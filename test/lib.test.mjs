import { test } from "node:test";
import assert from "node:assert/strict";
import { parseInvoice, buildCheckoutPlan, toBaseUnits, transitionNote, receiptCommitment, CONTRACTS, CHAIN_ID } from "../lib.mjs";

const HASH = "0x" + "ab".repeat(32);

test("parseInvoice FDUSD", () => {
  assert.deepEqual(parseInvoice("invoice 25 FDUSD for kopi-001"), { amount: "25", asset: "FDUSD", invoiceId: "kopi-001" });
});
test("parseInvoice BNB + reject garbage", () => {
  assert.equal(parseInvoice("charge 0.05 BNB meja-7").asset, "BNB");
  assert.throws(() => parseInvoice("pay someone somehow"));
});
test("toBaseUnits exact BigInt", () => {
  assert.equal(toBaseUnits("25", 18), "25000000000000000000");
  assert.equal(toBaseUnits("0.05", 18), "50000000000000000");
  assert.throws(() => toBaseUnits("1.1234567890123456789", 18));
});
test("plan core op is depositFor on BSC with real contracts", () => {
  const p = buildCheckoutPlan({ amount: "25", asset: "FDUSD", invoiceId: "kopi-001", merchantNoteAddressHash: HASH });
  assert.equal(p.chainId, 56); assert.equal(CHAIN_ID, 56);
  assert.match(p.steps[2].sdk, /depositFor/);
  assert.equal(p.contracts.PoolVault, CONTRACTS.PoolVault);
  assert.equal(p.dryRun, true);
});
test("plan warns without merchant registration + over cap", () => {
  const p = buildCheckoutPlan({ amount: "900", asset: "FDUSD", invoiceId: "big-1" });
  assert.equal(p.warnings.length, 2);
});
test("plan rejects bad hash / zero / bad asset", () => {
  assert.throws(() => buildCheckoutPlan({ amount: "1", invoiceId: "x", merchantNoteAddressHash: "0x123" }));
  assert.throws(() => buildCheckoutPlan({ amount: "0", invoiceId: "x" }));
  assert.throws(() => buildCheckoutPlan({ amount: "1", asset: "DOGE", invoiceId: "x" }));
});
test("note lifecycle happy path", () => {
  let s = "PENDING"; s = transitionNote(s, "ATTESTED"); s = transitionNote(s, "SPENDABLE"); s = transitionNote(s, "SPENT");
  assert.equal(s, "SPENT");
});
test("note lifecycle rejected -> ragequit, illegal jumps throw", () => {
  assert.equal(transitionNote("REJECTED", "RAGEQUIT"), "RAGEQUIT");
  assert.throws(() => transitionNote("PENDING", "SPENT"));
  assert.throws(() => transitionNote("SPENT", "PENDING"));
});
test("receipt commitment deterministic + invoice-bound", async () => {
  const a = await receiptCommitment({ invoiceId: "kopi-001", amount: "25", asset: "FDUSD", merchantNoteAddressHash: HASH });
  const b = await receiptCommitment({ invoiceId: "kopi-001", amount: "25", asset: "FDUSD", merchantNoteAddressHash: HASH });
  const c = await receiptCommitment({ invoiceId: "kopi-002", amount: "25", asset: "FDUSD", merchantNoteAddressHash: HASH });
  assert.equal(a, b); assert.notEqual(a, c); assert.match(a, /^0x[0-9a-f]{64}$/);
});
test("privacy model honest: deposit leg public, link shielded", () => {
  const p = buildCheckoutPlan({ amount: "10", asset: "BNB", invoiceId: "meja-7", merchantNoteAddressHash: HASH });
  assert.match(p.privacy.public[0], /deposit leg/);
  assert.match(p.privacy.shielded[0], /link/);
  assert.match(p.steps[6].sdk, /yieldFor/);
});
