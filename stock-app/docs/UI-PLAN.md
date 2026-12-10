# Shop Stock & Sell: UI plan

A phone-first stock manager and mini point of sale for any small shop: a spaza, a boutique, a hardware store,
a cafeteria, a pharmacy counter. Built for one hand, a busy counter and patchy internet.

## 1. Who uses it, and for what

| Person | Main jobs | Where |
| --- | --- | --- |
| **Owner** (Admin passcode) | Set up products, prices and places; receive deliveries; see takings and profit; void sales; reorder | Phone and computer |
| **Staff** (Owner passcode in the old app, now "Staff") | Ring up sales fast; look up where something is; receive a delivery; count a shelf | Phone at the counter |

Design rules that follow from this:
- **Selling is never more than two taps away** from anywhere: the Sell tab is in the middle of the bottom bar.
- **Big touch targets** (at least 44 px), thumb-reachable actions at the bottom, no hover-only controls.
- **Works offline.** Everything is saved on the device first and shared when the internet is back.
- **Nothing is lost when two phones work at once.** Stock levels are worked out from a log of movements
  (received, sold, counted, moved, damaged), so two sales on two phones add up instead of overwriting each other.
- **Any kind of shop:** categories, places, units (each, kg, litre, pack…) and currency are the shop's own.

## 2. Navigation

Bottom bar on phones, a side rail on wide screens:

| Tab | Purpose |
| --- | --- |
| **Home** | Today at a glance |
| **Sell** | The till (point of sale) |
| **Stock** | Every product, how many, and where |
| **Sales** | Sales history, receipts, voids |
| **More** | Reorder list, places, categories, shop settings, backup, sign out |

Top bar: shop name, a sync dot (green shared, amber waiting to share, grey this device only), and a
**scan** button that opens the barcode scanner from anywhere (it finds the product and opens it).

## 3. Screens

### 3.1 Home
- **Today:** takings, number of sales, items sold, gross profit (price minus cost), compared with the same weekday last week.
- **Last 7 days** bar chart of takings.
- **Needs attention:** out of stock and low stock (at or below each product's reorder level), one tap to the reorder list.
- **Best sellers** this week (quantity and takings).
- **Stock value** at cost and at selling price.
- Quick actions: New sale, Receive stock, Add product.

### 3.2 Sell (point of sale)
- Search box (name, SKU or barcode; a USB/Bluetooth barcode scanner typing into it and pressing Enter adds the item).
- Camera scan button.
- Category chips, then a grid of product tiles: colour/emoji, name, price, stock left (red when none).
- Tap a tile to add one; long-press or the cart to change quantity. Selling more than is in stock warns but is allowed
  (the count may be wrong; the sale must not be blocked).
- **Cart:** a bar fixed at the bottom on phones ("3 items · R 85.00 · Charge"), opening a sheet; a side panel on wide screens.
  Lines with − / + steppers and swipe/tap to remove; a discount (amount or %); tax shown when the shop charges it.
- **Charge:** payment method (Cash, Card, Mobile money, Other). Cash shows quick-tender buttons (exact, next round amounts)
  and the change to give.
- **Done:** a receipt screen with sale number, lines, totals and the shop's receipt note; Share (system share sheet / copy)
  and Print; "New sale" returns to the till. Stock is taken from the shop's selling place.

### 3.3 Stock
- Search, then filters: category, place, status (all / low / out), sort (name, quantity, value, recently changed).
- Each row: name, category, total quantity with unit and a status colour, and **where it is** ("Shelf 12 · Storeroom 40").
- Summary line: number of products, units, value.
- **Product sheet** (tap a row):
  - Header: name, price, cost, margin, SKU/barcode.
  - **Where it is:** quantity per place.
  - Actions: **Receive** (delivery: quantity, place, cost per unit), **Count** (set the real number on a shelf),
    **Move** (from one place to another), **Write off** (damaged, expired, lost), **Edit**, **Delete** (owner only).
  - **History:** every movement with who, when, why.
- **Add / edit product:** name, category (pick or type new), price, cost, unit, reorder level and reorder quantity,
  SKU, barcode (type or scan), colour/emoji for the till, notes; opening stock and its place when adding.

### 3.4 Sales
- Grouped by day with day totals; filter by payment method; search by sale number or product.
- Tap a sale for its receipt; owner can **Void** it with a reason (stock goes back, the sale stays in history, struck through).
- Export sales as CSV.

### 3.5 More
- **Reorder list:** everything at or below its reorder level with a suggested quantity; Share as a shopping list.
- **Places:** add, rename, remove places (shelf, storeroom, fridge, van, second branch…); choose the selling place.
- **Categories:** add, rename, remove.
- **Shop settings:** shop name, currency, tax (none / included in prices / added at the till, with rate), receipt note.
- **Backup:** export everything as a file, import a backup, export stock as CSV.
- Signed in as …, sign out.

## 4. States and feedback
- Empty states with the next step ("No products yet. Add your first product").
- A toast after every change ("Sold 3 items · R 85.00", "Received 24 × Coke 2L into Storeroom").
- Confirmations only for things that can't be undone easily (delete product, void sale).
- Offline: the sync dot turns amber; nothing is blocked.

## 5. Look and feel
- Clean Material-style surfaces, the existing green as the brand colour, amber for warnings, red for out of stock.
- Numbers in tabular figures; money always formatted in the shop's currency.
- Respects reduced-motion; sheets slide up from the bottom on phones.

## 6. Data
One shared document (as before), now shaped as `{ v: 2, products, locations, categories, movements, sales, settings }`.
Every record has an id and a change time; the server and each device **merge** documents (union by id, newest version
of each record) instead of replacing them, and quantities are summed from movements. The old cafeteria data is
converted once: each old item becomes a product with an opening stock movement at its old location.

## 7. Built now vs later
Built now: everything above. Later: individual staff accounts, customer accounts / credit ("book"), suppliers and
purchase orders, multiple tills with cash-up, printing to receipt printers over Bluetooth.
