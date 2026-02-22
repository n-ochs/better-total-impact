# Total Impact Guns Scraper

[Total Impact Guns](https://totalimpactguns.com) is a great shop, but their website search is painful. No filtering by brand, no price ranges, no full-text search — just page after page of products you have to scroll through manually.

This project fixes that. It scrapes their product catalog and gives you a local UI with actual search, brand filters, price ranges, and pagination. Everything runs locally on your machine.

## How It Works

A Bun-based scraper fetches product pages from totalimpactguns.com, parses the HTML, and stores everything in a local SQLite database. A lightweight API server exposes the data over REST, and a React frontend lets you browse and search through it all.

Three categories are supported: firearms, accessories, and ammo.

## Tech Stack

- **Runtime**: [Bun](https://bun.sh)
- **Backend**: Bun.serve API server + SQLite (`bun:sqlite`)
- **Frontend**: Vite + React + TypeScript + shadcn-ui + Tailwind CSS
- **Monorepo**: Turborepo

## Project Structure

```
packages/
├── api/              # Scraper, database, and API server
│   ├── src/
│   │   ├── server.ts     # REST API (port 3001)
│   │   ├── scraper.ts    # HTML scraper
│   │   ├── db.ts         # SQLite layer with FTS
│   │   └── __tests__/    # Property-based + unit tests
│   └── scrape.ts         # CLI scraper (legacy)
└── frontend/         # React UI
    └── src/
        ├── components/   # Product cards, filters, pagination
        ├── hooks/        # Data fetching hooks
        └── lib/api.ts    # API client
```

## Setup

```bash
bun install
```

## Usage

Start both the API server and frontend:

```bash
bun run dev
```

Or individually:

```bash
# API server (port 3001)
cd packages/api && bun run dev

# Frontend (port 5173)
cd packages/frontend && bun run dev
```

Open [http://localhost:5173](http://localhost:5173) and you're good to go.

## Tests

```bash
bun run test
```

The test suite includes property-based tests (100 iterations each) covering data round-trips, scraper stop conditions, progress reporting, concurrent scrape rejection, and search/filter correctness.

## CLI Scraper

If you just want the raw data without the UI:

```bash
cd packages/api && bun run scrape
```

This prompts you to pick a category and optional page limit, then dumps the results to a JSON file.
