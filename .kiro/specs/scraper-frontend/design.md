# Design Document: Scraper Frontend

## Overview

This design transforms the Total Impact Guns scraper from a CLI tool into a full-stack local application. The existing `scrape.ts` is refactored into an importable module. A Bun HTTP server provides a REST API layer. A Vite + React + TypeScript frontend with shadcn-ui replaces the terminal workflow. SQLite via `bun:sqlite` replaces flat JSON files for persistent, queryable storage.

The system runs entirely locally — no cloud services, no authentication, no deployment pipeline.

### Key Design Decisions

- **SQLite over JSON files**: Enables full-text search, filtering, pagination at the database level rather than loading entire datasets into memory.
- **Bun HTTP server over Express/Hono**: Zero additional dependencies — Bun's built-in `Bun.serve` handles routing and CORS.
- **Server-side pagination**: Products can number in the thousands; sending all to the client is wasteful.
- **Progress polling over WebSockets**: Simpler implementation — the frontend polls a status endpoint every 2 seconds during active scrapes.
- **Single active scrape per category**: Prevents duplicate work and race conditions in the database.

## Architecture

```mermaid
graph TB
    subgraph Browser
        FE[React Frontend<br/>Vite + shadcn-ui]
    end

    subgraph "Bun Process"
        API[API Server<br/>Bun.serve]
        SM[Scraper Module]
        DB[(SQLite<br/>bun:sqlite)]
    end

    subgraph External
        TIG[totalimpactguns.com]
    end

    FE -->|HTTP REST| API
    API -->|query/insert| DB
    API -->|invoke| SM
    SM -->|fetch HTML| TIG
    SM -->|progress callback| API
```

The Bun process hosts both the API server and scraper module in a single process. The frontend is a separate Vite dev server during development, built as static files for production.

### Request Flow

1. **Browse products**: Frontend → `GET /api/products/:category` → SQLite query → JSON response
2. **Trigger scrape**: Frontend → `POST /api/scrape/:category` → Scraper Module runs async → products inserted into SQLite → Frontend polls `GET /api/scrape/:category/status`
3. **Search/filter**: Frontend → `GET /api/products/:category?q=...&brand=...&minPrice=...&maxPrice=...&page=...` → SQLite FTS + WHERE clauses → paginated JSON response

## Components and Interfaces

### 1. Scraper Module (`src/scraper.ts`)

Refactored from `scrape.ts` into an importable module.

```typescript
interface ScrapeOptions {
  category: Category;
  maxPage?: number;
  onProgress?: (count: number) => void;
}

interface Product {
  name: string;
  url: string;
  imageUrl: string;
  price: string;
  rrpPrice: string;
  brand: string;
  productId: string;
}

type Category = "firearms" | "accessories" | "ammo";

function parseProducts(html: string): Product[];
async function scrapeCategory(options: ScrapeOptions): Promise<Product[]>;
```

- `parseProducts` is extracted as a pure function for testability.
- `scrapeCategory` replaces the old `scrapeSection` — accepts structured options, reports progress via callback, returns products instead of writing files.
- 1-second delay between fetches is preserved.
- Stops on 404, empty page, or non-200 status.

### 2. Database Layer (`src/db.ts`)

```typescript
interface DbProduct {
  id: number;
  name: string;
  url: string;
  imageUrl: string;
  price: string;
  rrpPrice: string;
  brand: string;
  productId: string;
  category: Category;
  scrapedAt: string; // ISO 8601 timestamp
}

interface ProductQuery {
  category: Category;
  q?: string;          // full-text search
  brand?: string;      // exact brand filter
  minPrice?: number;   // minimum price (numeric)
  maxPrice?: number;   // maximum price (numeric)
  page?: number;       // 1-indexed
  pageSize?: number;   // default 20
}

interface PaginatedResult<T> {
  data: T[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

function initDb(): Database;
function insertProducts(db: Database, products: Product[], category: Category): void;
function queryProducts(db: Database, query: ProductQuery): PaginatedResult<DbProduct>;
function getBrands(db: Database, category: Category): string[];
function getLatestScrapedAt(db: Database, category: Category): string | null;
```

### 3. API Server (`src/server.ts`)

```typescript
// Endpoints
// GET  /api/products/:category  — query products (pagination, search, filters)
// POST /api/scrape/:category    — trigger scrape (body: { maxPage?: number })
// GET  /api/scrape/:category/status — poll scrape progress
// GET  /api/brands/:category    — list brands for filter dropdown
```

In-memory scrape state tracking:

```typescript
interface ScrapeState {
  active: boolean;
  category: Category | null;
  productCount: number;
}
```

Only one scrape per category at a time. The server holds scrape state in memory (no persistence needed — scrapes are short-lived).

### 4. Frontend (`frontend/`)

```
frontend/
├── src/
│   ├── App.tsx              — main layout, category tabs
│   ├── components/
│   │   ├── CategoryTabs.tsx — tab navigation for categories
│   │   ├── ProductList.tsx  — product grid/list display
│   │   ├── ProductCard.tsx  — individual product card
│   │   ├── SearchBar.tsx    — full-text search input
│   │   ├── Filters.tsx      — brand dropdown + price range
│   │   ├── Pagination.tsx   — page navigation controls
│   │   └── ScrapeControl.tsx— refetch button + page limit + progress
│   ├── hooks/
│   │   ├── useProducts.ts   — fetch + state for product queries
│   │   └── useScrape.ts     — scrape trigger + polling
│   ├── lib/
│   │   └── api.ts           — API client functions
│   └── main.tsx
├── index.html
├── vite.config.ts
├── tailwind.config.ts
├── tsconfig.json
└── package.json
```

Key UI behaviors:
- Category tabs at the top (shadcn Tabs component)
- Search bar + filters below tabs
- Product grid as main content area
- Pagination at the bottom
- Scrape controls (refetch button, page limit input, progress indicator) in a toolbar area
- All controls disabled during active scrape, with spinner + "Fetched X products so far..." counter
- Product cards link to totalimpactguns.com in new tab
- "Last scraped: {timestamp}" displayed near the category tabs


## Data Models

### SQLite Schema

```sql
CREATE TABLE IF NOT EXISTS products (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  url TEXT NOT NULL,
  image_url TEXT NOT NULL,
  price TEXT NOT NULL,
  rrp_price TEXT NOT NULL,
  brand TEXT NOT NULL,
  product_id TEXT NOT NULL,
  category TEXT NOT NULL CHECK(category IN ('firearms', 'accessories', 'ammo')),
  scraped_at TEXT NOT NULL
);

CREATE INDEX idx_products_category ON products(category);
CREATE INDEX idx_products_brand ON products(category, brand);
CREATE INDEX idx_products_scraped_at ON products(category, scraped_at);
```

For full-text search:

```sql
CREATE VIRTUAL TABLE IF NOT EXISTS products_fts USING fts5(
  name, brand, price,
  content='products',
  content_rowid='id'
);
```

FTS triggers to keep the virtual table in sync:

```sql
CREATE TRIGGER products_ai AFTER INSERT ON products BEGIN
  INSERT INTO products_fts(rowid, name, brand, price) VALUES (new.id, new.name, new.brand, new.price);
END;

CREATE TRIGGER products_ad AFTER DELETE ON products BEGIN
  INSERT INTO products_fts(products_fts, rowid, name, brand, price) VALUES ('delete', old.id, old.name, old.brand, old.price);
END;
```

### Price Handling

Prices are stored as strings (e.g., `"$13.99"`) to preserve the original format. For numeric filtering (min/max price), the query layer strips the `$` and casts to REAL:

```sql
CAST(REPLACE(price, '$', '') AS REAL) BETWEEN :minPrice AND :maxPrice
```

### Scrape Session Strategy

Rather than a separate sessions table, each scrape writes products with the same `scraped_at` timestamp. The "latest" products for a category are those sharing the MAX `scraped_at` for that category:

```sql
SELECT * FROM products
WHERE category = :category
AND scraped_at = (SELECT MAX(scraped_at) FROM products WHERE category = :category)
```

This keeps the schema simple while supporting historical data. Old scrape data remains in the database but isn't shown by default.


## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system — essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

### Property 1: Product storage round-trip

*For any* list of valid Products and any Category, inserting them into the Database and then querying them back should return products with identical field values (name, url, imageUrl, price, rrpPrice, brand, productId, category) and all sharing the same scraped_at timestamp, with the total count matching the number inserted.

**Validates: Requirements 1.1, 1.2**

### Property 2: Latest scrape session query

*For any* Category with multiple scrape sessions (batches inserted at different timestamps), querying the latest products should return only the products from the most recent scraped_at timestamp, and none from earlier sessions.

**Validates: Requirements 1.3**

### Property 3: Scraper stop condition

*For any* sequence of pages where one page returns HTTP 404, a non-200 status, or zero products, the Scraper_Module should return exactly the products parsed from all pages before the termination page, and should not attempt to fetch any pages after the termination page.

**Validates: Requirements 2.3, 2.4**

### Property 4: Progress callback monotonicity

*For any* scrape run that fetches one or more pages, the progress callback should be called with a strictly non-decreasing sequence of product counts, where each reported count equals the cumulative number of products parsed so far.

**Validates: Requirements 2.5**

### Property 5: Concurrent scrape rejection

*For any* Category with an active Scrape_Session, a second scrape request for the same Category should be rejected with a 409 status code, while the original scrape continues unaffected.

**Validates: Requirements 3.4**

### Property 6: Combined search and filter correctness

*For any* combination of a search query, brand filter, and price range filter applied to a Category, every product in the result set should satisfy ALL applied conditions simultaneously: the search term appears in at least one of name, brand, or price; the brand matches the filter exactly; and the numeric price falls within the specified range.

**Validates: Requirements 6.1, 6.6**

## Error Handling

### API Server Errors

| Scenario | Status Code | Response Body |
|---|---|---|
| Invalid category parameter | 400 | `{ "error": "Invalid category. Must be one of: firearms, accessories, ammo" }` |
| Scrape already active for category | 409 | `{ "error": "Scrape already in progress for {category}" }` |
| Invalid pagination parameters | 400 | `{ "error": "Invalid page or pageSize parameter" }` |
| Database error | 500 | `{ "error": "Internal server error" }` |
| No scrape in progress (status check) | 200 | `{ "active": false, "productCount": 0 }` |

### Scraper Module Errors

- **Network failures**: If `fetch` throws (DNS failure, timeout), the scraper catches the error, logs it, and returns all products collected so far. No partial page data is included.
- **Malformed HTML**: `parseProducts` returns an empty array for pages where expected selectors aren't found. The scraper treats this as "zero products" and stops.
- **Invalid Max_Page_Limit**: The API server validates this before invoking the scraper. Values ≤ 0 or non-numeric values are rejected with 400.

### Frontend Error Handling

- **API unreachable**: Display a toast/alert indicating the API server is not running, with instructions to start it.
- **Scrape failure**: If the scrape status endpoint reports an error, display the error message and re-enable controls.
- **Empty results**: Show a friendly "No products found" message with a suggestion to adjust filters or trigger a refetch.

## Testing Strategy

### Test Runner and Configuration

- All tests use the **Bun test runner** (`bun test`)
- Coverage reports enabled via `bun test --coverage`
- **No fast-check library** — property-based tests are implemented using simple loop-based randomization with Bun's test runner
- Each property test runs a minimum of **100 iterations** with randomly generated inputs

### Property-Based Tests

Each correctness property from the design is implemented as a single test that generates random inputs and verifies the property holds across all iterations.

Property tests use a helper that generates random products, categories, search queries, and filter values. The generator creates products with randomized field values (random strings for names/brands, random price formats like `"$XX.XX"`).

| Property | Test File | Tag |
|---|---|---|
| Property 1: Product storage round-trip | `src/__tests__/db.test.ts` | Feature: scraper-frontend, Property 1: Product storage round-trip |
| Property 2: Latest scrape session query | `src/__tests__/db.test.ts` | Feature: scraper-frontend, Property 2: Latest scrape session query |
| Property 3: Scraper stop condition | `src/__tests__/scraper.test.ts` | Feature: scraper-frontend, Property 3: Scraper stop condition |
| Property 4: Progress callback monotonicity | `src/__tests__/scraper.test.ts` | Feature: scraper-frontend, Property 4: Progress callback monotonicity |
| Property 5: Concurrent scrape rejection | `src/__tests__/server.test.ts` | Feature: scraper-frontend, Property 5: Concurrent scrape rejection |
| Property 6: Combined search and filter correctness | `src/__tests__/db.test.ts` | Feature: scraper-frontend, Property 6: Combined search and filter correctness |

### Unit Tests

Unit tests complement property tests by covering specific examples, edge cases, and integration points:

- **`src/__tests__/scraper.test.ts`**: parseProducts with known HTML fixtures, empty HTML, malformed HTML, HTML with missing selectors
- **`src/__tests__/db.test.ts`**: empty category returns empty result, pagination boundary cases (page 0, page beyond total), getBrands returns distinct sorted brands, getLatestScrapedAt with no data returns null
- **`src/__tests__/server.test.ts`**: endpoint response shapes (correct JSON structure), CORS headers present, invalid category returns 400, scrape trigger returns 200, status endpoint returns correct shape

### Test Data Generation

A shared test utility (`src/__tests__/helpers.ts`) provides:

```typescript
function randomString(length: number): string;
function randomPrice(): string;  // e.g., "$12.34"
function randomProduct(): Product;
function randomProducts(count: number): Product[];
function randomCategory(): Category;
```

These generators use `Math.random()` for simplicity (no external PBT library needed). Each property test calls the generator in a loop of 100+ iterations.
