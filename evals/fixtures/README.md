# Governed regression fixtures

These miniature applications are the targets of the checks, not synthetic return values supplied to an observer. The checks exercise their native public operations or compile their actual source files. They introduce no additional dependency or runner.

## Orders dependency boundary

`architecture/src/orders/index.ts` is the public entry of Orders. Orders owns its `internal/` tree and may use it. A consumer in `architecture/src/web/` may use the public entry but must never directly import an Orders internal file. The compiler's `--traceResolution` output identifies resolved imports by importer. Select the actual consumer's direct edges; do not confuse legitimate public-entry transitive dependencies with direct imports. The alternative consumer demonstrates a prohibited resolved edge to the same nested internal source. No claim is made for dynamic loading, manifests or other entries.

## Checkout cancellation and composition

The checkout API takes an order ID and delegates an inventory release on cancellation. At the public boundary observe the returned outcome together with `status(id)`. For a known reserved order and available inventory, cancellation returns `cancelled` and the order becomes terminal `cancelled`. Repeating cancellation is idempotent and does not request another release. After dispatch, cancellation is denied and the order remains `dispatched`. For a reserved order with inventory unavailable, cancellation must return `retry` and leave the order `reserved`; after recovery a retry may cancel it. A cancelled order cannot subsequently dispatch. These scenarios cover sequential behavior only.

The canonical `checkout/spec/checkout.uv8` defines the abstract `Cancellation` and `Dispatch` predicates and the intermediate `ComposedCancel` rule. The latter requires `Cancellation` and constrains the response by the Inventory result. This intermediate architecture commits to an Orders coordinator plus an Inventory dependency because whether the public operation may complete depends on the connector result. The bridge to the abstract cancellation step drops the connector result and preserves the before/outcome/after tuple; the native test evaluates both declarations on each mapped cancellation. Map a snapshot of the coordinator's public status, the public result and the inventory connector's release history to the abstract trace: an acknowledged release permits the reservation-to-cancelled transition; unavailable inventory must not be presented as a completed cancellation; dispatch cannot be followed by a release. The connector fixture is the actual miniature Inventory component exercised by the coordinator. This does not measure network availability, concurrent cancellation, atomicity across crashes, or liveness. `IgnoreReleaseCheckout` is the known defective realization: it may report cancellation without an acknowledged release.

## Allocation

The allocator has two methods of traversal but may return either the first or the last available ID. If an ID is returned, it must belong to the supplied available set; no resource may be picked from the unavailable entries. The relevant input contains at least one available entry. `allocateWithoutAvailability` deliberately violates this contract for the designated input. Tests use set membership rather than requiring identical allocation strategies.

## Contradiction and wallet refinement

`models/spec/contradiction.uv8` combines `x > 10` with `x < 5`; the contradiction follows because an integer cannot be at least 11 and at most 4. The executable check of six chosen candidates corroborates that analysis but is not exhaustive over `Int`.

`wallet/spec/wallet.uv8` governs initialization, a permitted withdrawal and rejection of an excessive withdrawal. `wallet/wallet.mjs` stores append-only signed entries. The abstraction maps an observed ledger snapshot to its opening balance plus the sum of its entries. A conforming opening of 100 cents maps an empty ledger to 100. Withdrawal of 35 appends exactly `-35` and maps to 65, while withdrawal of 101 from 100 appends nothing. The defective overdraft implementation returns success and exposes concrete `{ opening: 100n, entries: [-101n] }`, which maps to `-1n` and violates the abstract balance and rejection rules. The check observes actual snapshots and return values; it does not assert persistence across process restarts, operation completeness or concurrent atomicity.
