# Sales coordinator customer directory

On the Customers page, **Assigned to Me** opens the current coordinator’s list.
**All Customers** includes customers assigned to someone else and customers
without a coordinator. The separate Customer type selector supports **All types**,
**Regular** and **End Customer**. All types includes missing and regional price
types. The named filters match the assigned RMP price type by trimmed,
case-insensitive name across price type IDs.

Search, status and additional customer filters apply before pagination. Changing
a filter restarts pagination. Opening an assigned profile and returning to the
directory preserves the filters in the URL.

The default view uses the existing people list. The other combinations use
`canto_api.v1_coordinator_customers` from migration
`20261215074500_squad_coordinator_customer_directory.sql`. Apply that migration
before publishing the web bundle. The function requires sales coordinator role 1
and returns only non-deleted role 3 customers. Customers outside the coordinator’s
assignment open a read-only contact dialog. Profile, order, media, assignment,
distributor and picker permissions stay unchanged.

## Verification

- Run `node --test apps/admin/src/squad/features/customers/*.test.mjs` and `npm run check:ui`.
- With the isolated Squad fixture database migrated, run
  `python -m unittest test_coordinator_customers test_people` in `tools/squad`.
- In each web layout, switch to All Customers, select End Customer and open an
  unassigned record. Verify the dialog has contact information and no management
  controls. Switch to Regular, open an assigned customer and check that returning
  restores both selections.
