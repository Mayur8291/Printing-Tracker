# Ready-made products on mobile and the Windows web app

The customer mobile catalogue is the reference for browsing. The sales coordinator uses the same product and selection flow, then chooses an authorized customer or dealership for prices, sizes, addresses and checkout. Customers order for their own account.

| Area | Mobile customer experience | Web and installed PWA |
|---|---|---|
| Entry | Ready-made opens on category tiles. Campaign banners can open a category, collection or product. | Ready-made is first for catalogue roles with ready-made access. The category grid uses account-visible categories and thumbnails. Campaigns use the account’s banner feed and catalogue destinations. |
| Category reels | Open a category, switch via its rail, browse collections horizontally or open one in full. | The category rail and collection reels share product selection with View all. Returning from a product restores the browse position. The rail offers explicit hide and show buttons. |
| Continuous browsing | Scroll to reveal more categories, collections and products. | The category grid, category rail, collection list, horizontal product reels and View all request subsequent pages on approach. A failed request offers Retry at the same position. |
| Product cards | Product photo, availability, name, DN, MRP and colour identify the item before detail. | Reels, View all and product search use the same card. Missing figures have explicit placeholders. |
| Search | Find categories, brands and products. A product may occur in multiple collections. | Search offers matching categories and brands alongside product cards. Ambiguous product matches prompt for their category and collection before sizing or selection. |
| Multi-select | Long press to start, tap further products, select a collection or category, clear or undo. | Touch and mouse holds start selection. Each card also has a keyboard-accessible selection button. Category counts follow the picks. Whole-category and collection actions include products beyond the visible page. The same product in two collections retains both identities. |
| Stock | A customer sees combined availability. | Every internal role with catalogue access sees separate 1-day and 3-day counts in cards, detail, size selection and optional shared stock text. Customers and dealers see combined stock. Unknown stock stays unknown. |
| Detail and photos | Inspect gallery, price, sizes and availability, then select quantities. | Product detail has enlarged photos, zoom, swipe and keyboard navigation. Sizes and prices come from the chosen customer and collection. |
| Bulk sizing | Move between selected products, record quantities and configure lines. | Choose sizes supports moving between products, per-size quantities, notes and branding. Adding the group fetches current variants and prices for the target account and validates the entire selection before updating the cart. |
| Sharing and catalogue files | Share selected products with photos and optional size stock. Generate a catalogue for a chosen scope. | Prepare a batch, then share photos or text using available browser actions. Desktop users can download a ZIP or copy the caption. Missing photos still allow a details download. Catalogue download opens the existing document flow with the active category, brand or product where the role permits it. |
| Order ownership | The customer uses their own pricing and delivery addresses. | The coordinator can browse and select first. Customer selection gates sizing for an order, quoting and placement. Changing customer clears the previous working order after confirmation. |
| Recovery | Mobile owns app lifecycle, gestures and share-sheet continuation. | Selected products and unfinished bulk quantities restore in the same browser tab and account context. A cart already transferred to order review lasts for the current page session. Sharing each batch uses an explicit browser action. |

## Verification

- Exercised the React catalogue in Chromium with a two-category fixture. Horizontal reels and View all appended the second product page automatically. Selecting a collection included all 27 products. Selecting a category included all 54 across its two collections.
- Verified mouse hold and emulated touch hold, cross-category selection, clear and undo, same-tab selection recovery, text sharing with missing photos, and customer and dealer combined stock versus internal split stock.
- Sized products from two collections and checked both SKU lines, the chosen customer and the delivery address in the coordinator quote request. Separately tested invalid and unauthorized customer links and that scoped person lookup precedes price requests.
- A separate mobile-width browser check selected 21 products, prepared a ZIP with product photos and details, moved to the next share batch and verified that switching identity cleared the displayed picks.
- Pure model tests cover role-specific stock, missing and zero quantities, DN and MRP formatting, scoped selection identity, pagination, cancellation and repeated cursors.
- The Windows experience uses the shared browser/PWA bundle. Browser interaction checks ran in desktop Chromium with touch emulation. Physical Windows touch input, an OS share recipient and live order placement were outside these checks.
