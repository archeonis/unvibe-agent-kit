# When an intermediate model earns its place

`Percentage` already fixes its observable domain. A second formal type that repeats the same bounds but names the target-language representation does not help. Choose the code representation and check the public boundary directly.

A persistent wallet is different if its public state is an exact balance in cents but storage records an opening balance and signed ledger entries. A ledger model earns its place if the change must establish that append-only storage, replay and rejected withdrawals preserve the observable balance. The abstraction maps a valid ledger to `opening + sum(entries)`. Record what makes a ledger valid, which entries are visible at a snapshot, and what the storage atomicity assumption covers.

- Initialization: the empty ledger maps to the opening balance, which must be nonnegative.
- Apply: a permitted withdrawal of `n` cents appends `-n` once; the mapped result is the old balance minus `n`. The public result must be one that the abstract withdrawal permits.
- Reject: for an excessive amount, the public result reports rejection and the old mapped balance is preserved. An unavailable-storage result is allowed only if the abstract contract permits it under the documented conditions.

For example, opening with 100 and appending `-35` yields an abstract balance of 65. That is a witness for this concrete transition only. If a candidate refinement accepts withdrawal of 101 from the initial ledger and appends `-101`, balance `-1` falsifies invariant preservation for that transition once both contracts and the mapping have been checked. Testing openings and amounts from 0 through 10 without finding a violation says nothing about openings outside that bound or concurrent appends. An engine that cannot model replay must report that obligation as unsupported, not passed.

Run implementation checks against the actual public wallet API and observe replay or recovery when those behaviors matter. Test a ledger helper separately only if it warrants its own regression protection. Do not model ordinary storage code line for line.
