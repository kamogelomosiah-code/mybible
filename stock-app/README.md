# Stock & Sell

A phone-first stock manager and till (mini point of sale) for any small shop: spaza, boutique, hardware,
cafeteria, pharmacy counter. React + Vite on the front end, Express on the server.
On Render it is served by the main site's server at **`/stock`** (settings in the [main README](../README.md#stock-manager-at-stock)). The full UI plan is in
[docs/UI-PLAN.md](docs/UI-PLAN.md).

## What it does (3 Dec 2026)

| | |
| --- | --- |
| **Sell** | Product tiles with stock left, search, category chips, barcode (camera, USB/Bluetooth scanner or typed), cart with quantity steppers and discount, tax (none / included / added), Cash with change, Card, Mobile money, receipt to share or print |
| **Stock** | Every product with its total and **where it is** (shop floor, storeroom, fridge, van…), filters for low / out, sort, value at cost. Per product: receive a delivery, count a shelf, move between places, write off, full history |
| **Home** | Today's takings, sales, items and profit vs last week, a 7-day chart, what needs attention, best sellers, stock value |
| **Sales** | History by day, receipts, void with reason (stock goes back), CSV export |
| **More** | Reorder list (share as a shopping list), places, categories, shop name, currency, tax, receipt note, backup and import, stock CSV |
| **Roles** | Owner (`ADMIN_PASSCODE`): everything. Staff (`OWNER_PASSCODE`, kept for older setups): sell, look up, receive, count, move |
| **Offline and shared** | Saved on the device first. With MasterAPI connected, every phone shares one shop; records are **merged**, and stock is the sum of movements, so two phones selling at once both count |

The old cafeteria data is converted automatically the first time (each item becomes a product with its stock at its old location).
**Not verified:** the camera barcode reader on a real phone (needs Chrome/Edge on Android or Samsung Internet; other browsers can type the code), MasterAPI on Render.

## Run locally

**Prerequisite:** Node.js 18 or newer.

```bash
npm install
cp .env.example .env     # then fill in what you need (see below)
npm run dev              # http://localhost:3000
```

With nothing set, development uses the demo passcodes **admin123** (Owner) and **owner123** (Staff).

### Settings

| Variable | What it does |
| --- | --- |
| `OWNER_PASSCODE`, `ADMIN_PASSCODE` | The sign-in passcodes. **Required in production.** |
| `SESSION_SECRET` | Signs sessions; set a long random value |
| `MASTERAPI_URL`, `MASTERAPI_KEY` | Shared stock and AI through MasterAPI (optional) |
| `GEMINI_API_KEY` | Fallback AI if MasterAPI cannot answer (optional) |

Other scripts: `npm run lint` (type check), `npm run build`, `npm start` (runs the built server).

## Layout

```
src/components/   screens (Dashboard, InventoryList, Scanner, Orders, StockHistory, CopilotView, …)
src/inventoryEngine.ts   stock logic and browser storage
api.ts            The API (sign-in, shared stock, AI) as an Express app, mounted at /stock/api by ../server.mjs
server.ts         Runs it alone for development: sign-in (/api/login), shared stock (/api/state) and AI (/api/gemini/*). The keys stay here
src/lib/cloudSync.ts   keeps the stock the same on every device
```
