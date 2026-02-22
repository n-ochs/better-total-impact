---
inclusion: auto
---

# Total Impact Guns Scraper — Agent Context

## What This Project Does

This is a full-stack local application for scraping and browsing product listings from [totalimpactguns.com](https://totalimpactguns.com). A React frontend lets users browse, search, and filter products by category. A Bun API server bridges the frontend and the scraper/database layer. Data is stored in SQLite for fast querying.

The original CLI scraper (`scrape.ts`) still exists but the preferred workflow is now through the browser UI.

## Source Website

- Firearms: https://totalimpactguns.com/firearms/
- Accessories: https://totalimpactguns.com/firearm-accessories/
- Ammo: https://totalimpactguns.com/ammo/

## Tech Stack

- Runtime: Bun
- Language: TypeScript
- Backend: Bun.serve (API server on port 3001)
- Frontend: Vite + React + TypeScript (dev server on port 5173)
- UI: shadcn-ui + Tailwind CSS
- Database: SQLite via `bun:sqlite`
- HTML parsing: node-html-parser
- Testing: Bun test runner (`bun test`)

## Architecture

```
Browser (React frontend, port 5173)
  ↕ HTTP REST
Bun process (API server, port 3001)
  ├── Scraper Module (fetches HTML from totalimpactguns.com)
  └── SQLite Database (products.db)
```

- The API server and scraper run in a single Bun process.
- The frontend is a separate Vite dev server during development.
- No cloud services, no authentication, everything runs locally.

## Key Files

| File | Purpose |
|---|---|
| `src/server.ts` | API server — routes, CORS, scrape state tracking |
| `src/db.ts` | Database layer — init, insert, query, FTS search |
| `src/scraper.ts` | Scraper module — `parseProducts`, `scrapeCategory` |
| `src/types.ts` | Shared TypeScript interfaces |
| `frontend/` | React frontend (Vite + shadcn-ui) |
| `scrape.ts` | Original CLI scraper (still works, legacy) |
| `products.db` | SQLite database file (gitignored) |

## Data Storage

### SQLite Database (primary)

Product data is stored in `products.db` (SQLite) with full-text search support. Each product has: name, url, imageUrl, price, rrpPrice, brand, productId, category, and scraped_at timestamp.

The database supports:
- Server-side pagination
- Full-text search across name, brand, and price
- Brand filtering and price range filtering
- Historical scrape sessions (latest shown by default)

### JSON Files (legacy)

The old JSON files (`ammo.json`, `firearms.json`, `accessories.json`) still exist in the project root from the CLI scraper. They are gitignored and not used by the frontend/API.

## Product Schema

```typescript
interface Product {
  name: string;       // product name
  url: string;        // full product page URL
  imageUrl: string;   // product image URL
  price: string;      // current price (e.g. "$13.99")
  rrpPrice: string;   // recommended retail price, may be empty
  brand: string;      // brand name
  productId: string;  // BigCommerce product ID
}
```

## API Endpoints

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/products/:category` | Query products (pagination, search, filters) |
| POST | `/api/scrape/:category` | Trigger a scrape (body: `{ maxPage?: number }`) |
| GET | `/api/scrape/:category/status` | Poll scrape progress |
| GET | `/api/brands/:category` | List brands for filter dropdown |

## How to Search the Data

### Preferred: Use the Frontend UI

1. Start the API server: `bun run server`
2. Start the frontend: `bun run --cwd frontend dev`
3. Open http://localhost:5173
4. Select a category tab, use the search bar and filters

### CLI: Quick searches with JSON files

The old JSON-based CLI scripts still work for quick one-off searches:

#### Find by caliber/type

```bash
bun -e '
const data = JSON.parse(await Bun.file("ammo.json").text());
const results = data.filter(p => p.name.toLowerCase().includes("9mm"));
results.forEach(p => console.log(`${p.name} — ${p.price}`));
'
```

#### Find by brand

```bash
bun -e '
const data = JSON.parse(await Bun.file("firearms.json").text());
const results = data.filter(p => p.brand.toLowerCase().includes("smith"));
results.forEach(p => console.log(`${p.name} — ${p.price}`));
'
```

#### Find by price range

```bash
bun -e '
const data = JSON.parse(await Bun.file("ammo.json").text());
const results = data.filter(p => {
  const price = parseFloat(p.price.replace("$", ""));
  return price > 0 && price <= 15;
});
results.forEach(p => console.log(`${p.name} — ${p.price}`));
'
```

> **Note:** These CLI examples use the legacy JSON files. The preferred way to search is through the frontend UI, which queries the SQLite database with full-text search and filtering.

## Notes for Agents

- The project has two data sources: SQLite (`products.db`) is primary, JSON files are legacy. Prefer querying the database.
- The API server must be running for the frontend to work. Start it with `bun run server`.
- Only one scrape per category can run at a time. The API returns 409 if a scrape is already active.
- Prices are strings with a `$` prefix. Parse with `parseFloat(price.replace("$", ""))` for numeric comparisons.
- The `rrpPrice` field may be empty if the product has no listed RRP.
- The scraper uses a 1-second delay between page fetches. Don't modify this without the user asking.
- If the database has no data for a category, the API returns an empty result set (not an error). Suggest the user trigger a refetch from the UI.
- If JSON files don't exist and the user wants CLI search, tell them to run `bun run scrape.ts` first.
- Frontend dev server runs on port 5173, API server on port 3001.
