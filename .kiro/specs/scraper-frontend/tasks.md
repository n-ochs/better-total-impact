# Tasks: Scraper Frontend

## Task 1: Project Setup and Scaffolding

- [x] 1.1 Create `src/` directory for backend code (scraper, db, server)
- [x] 1.2 Scaffold the Vite + React + TypeScript frontend in `frontend/` using `bun create vite frontend --template react-ts`
- [x] 1.3 Install and configure Tailwind CSS and shadcn-ui in the frontend
- [x] 1.4 Update root `package.json` with scripts for running the API server and frontend
- [x] 1.5 Create shared types file `src/types.ts` with Product, Category, DbProduct, ProductQuery, PaginatedResult, ScrapeOptions, and ScrapeState interfaces

## Task 2: Scraper Module Refactor

- [x] 2.1 Create `src/scraper.ts` — extract `parseProducts` and `decodeEntities` from `scrape.ts` as exported pure functions
- [x] 2.2 Implement `scrapeCategory(options: ScrapeOptions): Promise<Product[]>` that accepts category, maxPage, and onProgress callback
- [x] 2.3 Ensure 1-second delay between fetches, stop on 404/empty/non-200, and invoke onProgress after each page

## Task 3: Database Layer

- [x] 3.1 Create `src/db.ts` — implement `initDb()` that creates the products table, FTS virtual table, indexes, and triggers using `bun:sqlite`
- [x] 3.2 Implement `insertProducts(db, products, category)` that inserts a batch of products with a shared scraped_at timestamp
- [x] 3.3 Implement `queryProducts(db, query)` with server-side pagination, FTS search, brand filter, and price range filter (AND logic)
- [x] 3.4 Implement `getBrands(db, category)` returning distinct sorted brands for the latest scrape session
- [x] 3.5 Implement `getLatestScrapedAt(db, category)` returning the most recent timestamp or null

## Task 4: API Server

- [x] 4.1 Create `src/server.ts` — implement Bun.serve with CORS headers and route matching
- [x] 4.2 Implement `GET /api/products/:category` endpoint with query params for pagination, search, and filters
- [x] 4.3 Implement `POST /api/scrape/:category` endpoint that triggers scrapeCategory async, tracks in-memory scrape state, and inserts results into DB on completion
- [x] 4.4 Implement `GET /api/scrape/:category/status` endpoint returning current scrape progress
- [x] 4.5 Implement `GET /api/brands/:category` endpoint
- [x] 4.6 Add input validation (invalid category → 400, concurrent scrape → 409, invalid pagination → 400)

## Task 5: Frontend — Core Layout and Category Selection

- [x] 5.1 Create `frontend/src/lib/api.ts` with API client functions (fetchProducts, triggerScrape, fetchScrapeStatus, fetchBrands)
- [x] 5.2 Create `frontend/src/components/CategoryTabs.tsx` — three tabs for firearms, accessories, ammo with visual active indicator
- [x] 5.3 Create `frontend/src/App.tsx` — main layout with CategoryTabs, wires up category selection state, displays scraped_at timestamp

## Task 6: Frontend — Product Display and Pagination

- [x] 6.1 Create `frontend/src/components/ProductCard.tsx` — displays name, brand, price, rrpPrice, image; links to product URL in new tab
- [x] 6.2 Create `frontend/src/components/ProductList.tsx` — renders grid of ProductCards
- [x] 6.3 Create `frontend/src/components/Pagination.tsx` — previous/next/page number controls
- [x] 6.4 Create `frontend/src/hooks/useProducts.ts` — manages product fetch state, pagination, triggers re-fetch on category/page/filter changes

## Task 7: Frontend — Search, Filters, and Scrape Controls

- [x] 7.1 Create `frontend/src/components/SearchBar.tsx` — text input for full-text search, resets pagination on change
- [x] 7.2 Create `frontend/src/components/Filters.tsx` — brand dropdown (populated from API) + min/max price inputs, resets pagination on change
- [x] 7.3 Create `frontend/src/components/ScrapeControl.tsx` — refetch button, max page limit input, progress spinner with "Fetched X products so far..." counter
- [x] 7.4 Create `frontend/src/hooks/useScrape.ts` — manages scrape trigger, polls status endpoint every 2s, disables controls during active scrape, re-fetches products on completion
- [x] 7.5 Wire up empty state: display "No data available" message with refetch suggestion when API returns empty results

## Task 8: Test Helpers and Property-Based Tests

- [x] 8.1 Create `src/__tests__/helpers.ts` with randomString, randomPrice, randomProduct, randomProducts, randomCategory generators
- [x] 8.2 Write property test for Property 1 (Product storage round-trip) in `src/__tests__/db.test.ts` — 100 iterations
- [x] 8.3 Write property test for Property 2 (Latest scrape session query) in `src/__tests__/db.test.ts` — 100 iterations
- [x] 8.4 Write property test for Property 3 (Scraper stop condition) in `src/__tests__/scraper.test.ts` — 100 iterations with mocked fetch
- [x] 8.5 Write property test for Property 4 (Progress callback monotonicity) in `src/__tests__/scraper.test.ts` — 100 iterations with mocked fetch
- [x] 8.6 Write property test for Property 5 (Concurrent scrape rejection) in `src/__tests__/server.test.ts` — 100 iterations
- [x] 8.7 Write property test for Property 6 (Combined search and filter correctness) in `src/__tests__/db.test.ts` — 100 iterations

## Task 9: Unit Tests

- [x] 9.1 Write unit tests for parseProducts in `src/__tests__/scraper.test.ts` — known HTML fixtures, empty HTML, malformed HTML, missing selectors
- [x] 9.2 Write unit tests for DB queries in `src/__tests__/db.test.ts` — empty category, pagination boundaries, getBrands distinct/sorted, getLatestScrapedAt null case
- [x] 9.3 Write unit tests for API endpoints in `src/__tests__/server.test.ts` — response shapes, CORS headers, invalid category 400, scrape trigger 200, status endpoint shape
- [x] 9.4 Configure `bun test --coverage` in package.json scripts

## Task 10: Documentation Updates

- [x] 10.1 Update `README.md` with new project structure, setup instructions, and how to run both the API server and frontend
- [x] 10.2 Update `.kiro/steering/agents.md` to reflect the new tech stack, architecture, and data storage approach
