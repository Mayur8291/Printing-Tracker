# Scott One filter counts, 15 December 2026

The red number means the total results for an option within the current account's permissions, including subsequent pages. Controls that clear search or another filter use the destination scope. Counts may overlap. Zero is a real result. Missing or failed metadata leaves the number blank.

The new read is canto_api.v1_filter_counts. It accepts up to 64 named queries, each with a source and arguments, and returns decimal strings with a server snapshot timestamp. The shared client combines duplicate requests and reads up to 20 at a time. The list and badge reads remain separate. When changing membership rules, update the corresponding sa_domain helper and compare against paginated list results.

## Delivery

The migration is 20261215120504. Web source and the shared SDK are included directly. The native working source is maintained separately from the Git branches' Expo starter. The [native change set](native-filter-counts-20261215.patch) applies to the immediately preceding 2.0.5 coordinator search source, including its own SDK revision. It was applied in isolation and compared to the working sources before export. Do not apply it to the starter.

| Platform | Build | Production channel | Expo group |
|---|---|---|---|
| iOS | 46 | production-push | 706c1df4-0611-48eb-8df7-c60874dfb745 |
| Android | 47 | production-push | a9e50489-9a47-4e6c-914d-617e20756ec3 |

The previous iOS and Android groups were 959ed43a-0cbd-4c0e-87c0-524d1bf9c458 and 40039fd2-cda3-473e-9cc3-d3480a1249e6. If a rollback is required, republish the matching previous group for each affected runtime and revert the scoped web change. Leave the additive API available for installed clients.

## Verification and scope

Mobile TypeScript and 179 tests passed, including a mounted coordinator directory test. The pre-change Hermes source matched both installed runtimes. Both web versions passed their production build checks and unit tests. Database checks cover synthetic paging, status and role isolation. Production customer data was not used for testing.

Covered areas include commercial and workforce directories, order and job filters, fulfillment, tasks, goals, targets, catalogue, promotions, documents, production queues, stock, sales, jobs and settings. Native HTML options use numeric text when open. Selected fields and button groups use red badges. Search and dates feed the result counts where supported.

The inventory also includes controls that need other data sources. No totals are claimed for client-side media exception detection, design option compatibility, item detail sections, selection-only inputs, aggregate performance views without a record list, or sync and transfer history. Some secondary lookup and reconciliation controls still lack badges. Test on signed-in devices before declaring full visual coverage across all roles.
