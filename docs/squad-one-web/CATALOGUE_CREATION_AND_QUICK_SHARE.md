# Catalogue creation and Quick Share

The comparison follows the customer mobile app from the ready-made category rail and product detail into catalogue setup, document history and the share sheet. The web app uses the same document service and account permissions. Sales coordinators use their selected customer's commercial context for product sharing.

| Area | Gap found in the previous web release | Change |
|---|---|---|
| Entry | Creating a PDF opened a new browser tab. A collection reel lacked its own entry. | The app opens the creator over the current shopping session from the grid, category, collection or product. Closing it returns to the selection. The direct Documents route also works. |
| Choosing content | The generic include/exclude form showed unscoped options. | The content summary opens a visual picker. A category entry opens its brands and a brand entry opens its products. Selection spans all pages and supports exclusions. Clearing the last item blocks Continue. |
| PDF presentation | Products per row, mobile margin validation and reset of saved details were missing. | The creator offers two, three or four products per row, fixed or percentage margin, stock, company description, bank details, address, remarks and terms. Successful settings are stored separately for each signed-in account and environment. |
| Terms and delivery | Choosing a terms file needed a second upload action. Typed terms could accompany a file. | File selection starts verification. A verified attachment replaces typed terms in the request. Download and email are distinct delivery choices. |
| Recovery and document status | Reloading after an uncertain catalogue request could generate a new command. The history used a generic table. | The browser can resume a submitted request with the same identifier. History cards show document-specific counts, status and delivery. The detail view shows generation progress, PDF preview, save and share actions, regeneration for expired files and retry for failed catalogue email. |
| Quick Share | The browser prepared captions from browse data, required a manual preparation step and lacked the mobile photo-to-message continuation. | Preparation starts on entry. Customer and dealer shares read the exact product, category and brand projection. Internal shares use authorized detail and size reads. A fresh detail read can supply an alternate photo. |
| Photos and inventory | Failed photo preparation could block the remaining share. A single caption could exceed the mobile message limit. | Verified photos precede stock messages, with continuation across parts. Long messages split at product or size boundaries. The user can copy or download details when a photo or native file sharing is unavailable. Staff retain separate one-day and three-day figures. |
| Browser handoff | Desktop file destinations depend on browser and installed apps. | Each native share sheet opens on a user action. ZIP, text, PDF preview and file download remain available alongside the native actions. |

## Verification

The browser regression checks cover a 21-product selection, a fallback photo, ZIP bytes, a separate inventory message, switching identity, a narrow viewport, clearing the catalogue scope, the grid setting, margin and email request fields, and replaying an interrupted request after a reload. The recovery check compares the entire original request and identifier. Staging verification generated a one-product, four-column PDF and read back the PDF bytes.

A browser test can verify the file handed to the operating system. Delivery to a particular recipient, the layout of a Windows share sheet and physical-device appearance require a check on that device.
