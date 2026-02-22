import { initDb, insertProducts, queryProducts, getBrands, getLatestScrapedAt } from "./db";
import { scrapeCategory } from "./scraper";
import type { Category, ScrapeState } from "./types";

const CORS_HEADERS: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
};

const VALID_CATEGORIES = ["firearms", "accessories", "ammo"] as const;

export function isValidCategory(value: string): value is Category {
  return VALID_CATEGORIES.includes(value as Category);
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...CORS_HEADERS },
  });
}

export const scrapeStates: Record<string, ScrapeState> = {};

const db = initDb();

export const server = Bun.serve({
  port: 3001,
  async fetch(req) {
    const url = new URL(req.url);
    const { pathname } = url;
    const method = req.method;

    // Handle CORS preflight
    if (method === "OPTIONS") {
      return new Response(null, { status: 204, headers: CORS_HEADERS });
    }

    // Route: GET /api/products/:category
    const productsMatch = pathname.match(/^\/api\/products\/([^/]+)$/);
    if (productsMatch && method === "GET") {
      const category = productsMatch[1]!;
      if (!isValidCategory(category)) {
        return jsonResponse(
          { error: "Invalid category. Must be one of: firearms, accessories, ammo" },
          400
        );
      }

      const page = url.searchParams.get("page");
      const pageSize = url.searchParams.get("pageSize");

      if (page !== null && (isNaN(Number(page)) || Number(page) < 1)) {
        return jsonResponse({ error: "Invalid page or pageSize parameter" }, 400);
      }
      if (pageSize !== null && (isNaN(Number(pageSize)) || Number(pageSize) < 1)) {
        return jsonResponse({ error: "Invalid page or pageSize parameter" }, 400);
      }

      const query: Record<string, unknown> = { category };
      if (url.searchParams.has("q")) query.q = url.searchParams.get("q")!;
      if (url.searchParams.has("brand")) query.brand = url.searchParams.get("brand")!;
      if (url.searchParams.has("minPrice")) query.minPrice = Number(url.searchParams.get("minPrice"));
      if (url.searchParams.has("maxPrice")) query.maxPrice = Number(url.searchParams.get("maxPrice"));
      if (page !== null) query.page = Number(page);
      if (pageSize !== null) query.pageSize = Number(pageSize);

      const result = queryProducts(db, query as any);
      const scrapedAt = getLatestScrapedAt(db, category);

      return jsonResponse({ ...result, scrapedAt });
    }

    // Route: POST /api/scrape/:category
    const scrapeMatch = pathname.match(/^\/api\/scrape\/([^/]+)$/);
    if (scrapeMatch && method === "POST") {
      const category = scrapeMatch[1]!;
      if (!isValidCategory(category)) {
        return jsonResponse(
          { error: "Invalid category. Must be one of: firearms, accessories, ammo" },
          400
        );
      }

      if (scrapeStates[category]?.active) {
        return jsonResponse(
          { error: `Scrape already in progress for ${category}` },
          409
        );
      }

      let maxPage: number | undefined;
      try {
        const body = (await req.json()) as { maxPage?: number };
        if (body.maxPage !== undefined) {
          maxPage = Number(body.maxPage);
        }
      } catch {
        // No body or invalid JSON — that's fine, maxPage stays undefined
      }

      scrapeStates[category] = { active: true, category, productCount: 0 };

      // Fire and forget — don't await
      scrapeCategory({
        category,
        maxPage,
        onProgress: (count: number) => {
          if (scrapeStates[category]) {
            scrapeStates[category].productCount = count;
          }
        },
      })
        .then((products) => {
          if (products.length > 0) {
            insertProducts(db, products, category);
          }
          scrapeStates[category] = { active: false, category, productCount: products.length };
        })
        .catch(() => {
          scrapeStates[category] = { active: false, category: null, productCount: 0 };
        });

      return jsonResponse({ message: `Scrape started for ${category}` });
    }

    // Route: GET /api/scrape/:category/status
    const statusMatch = pathname.match(/^\/api\/scrape\/([^/]+)\/status$/);
    if (statusMatch && method === "GET") {
      const category = statusMatch[1]!;
      if (!isValidCategory(category)) {
        return jsonResponse(
          { error: "Invalid category. Must be one of: firearms, accessories, ammo" },
          400
        );
      }

      const state = scrapeStates[category];
      if (!state) {
        return jsonResponse({ active: false, productCount: 0 });
      }

      return jsonResponse(state);
    }

    // Route: GET /api/brands/:category
    const brandsMatch = pathname.match(/^\/api\/brands\/([^/]+)$/);
    if (brandsMatch && method === "GET") {
      const category = brandsMatch[1]!;
      if (!isValidCategory(category)) {
        return jsonResponse(
          { error: "Invalid category. Must be one of: firearms, accessories, ammo" },
          400
        );
      }

      const brands = getBrands(db, category);
      return jsonResponse(brands);
    }

    // No route matched
    return jsonResponse({ error: "Not found" }, 404);
  },
});

console.log(`API server running on http://localhost:${server.port}`);
