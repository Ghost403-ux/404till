# 404Till — HackQuest submission draft (Privacy Pools track)

Tagline: Private merchant checkout on BNB Chain — customers pay invoices into
Privacy Pools v2, merchants receive blind notes, idle till earns ppUSDT yield.

Problem: crypto checkout publishes the merchant's whole till — customers,
amounts, supplier payments — on a public explorer forever.
Solution: invoice checkout via Privacy Pools v2 `depositFor` on BNB Chain
(chainId 56). Note created blindly for the merchant (noteAddressHash), ASP
screening for compliance, ragequit recovery, selective-disclosure receipt
commitment for bookkeeping, idle sweep to ppUSDT yield.
Demo: dry-run plan builder (exact SDK steps + live contract addresses,
10/10 tests). Execution gated on v2 SDK early access + funded wallet — stated
honestly in app/README/video. Contracts code-verified live on BSC 20 Dec 2026.
Links: repo/app/X/video filled at submit time. Deadline 16 Jan 2027 06:59 WIB.
