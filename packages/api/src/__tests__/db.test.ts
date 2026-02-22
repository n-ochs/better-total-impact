import { describe, test, expect } from "bun:test";
import { Database } from "bun:sqlite";
import type { Product, Category, DbProduct } from "../types";
import { randomProduct, randomProducts, randomCategory, randomPrice, randomString } from "./helpers";
import { insertProducts, queryProducts, getBrands, getLatestScrapedAt } from "../db";

// --- Test DB helper ---

function createTestDb(): Database {
  const db = new Database(":memory:");
  db.exec("PRAGMA journal_mode = WAL;");
  db.exec(`CREATE TABLE IF NOT EXISTS products (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL, url TEXT NOT NULL, image_url TEXT NOT NULL,
    price TEXT NOT NULL, rrp_price TEXT NOT NULL, brand TEXT NOT NULL,
    product_id TEXT NOT NULL,
    category TEXT NOT NULL CHECK(category IN ('firearms', 'accessories', 'ammo')),
    scraped_at TEXT NOT NULL
  );`);
  db.exec(`CREATE INDEX IF NOT EXISTS idx_products_category ON products(category);`);
  db.exec(`CREATE INDEX IF NOT EXISTS idx_products_brand ON products(category, brand);`);
  db.exec(`CREATE INDEX IF NOT EXISTS idx_products_scraped_at ON products(category, scraped_at);`);
  db.exec(`CREATE VIRTUAL TABLE IF NOT EXISTS products_fts USING fts5(name, brand, price, content='products', content_rowid='id');`);
  db.exec(`CREATE TRIGGER IF NOT EXISTS products_ai AFTER INSERT ON products BEGIN INSERT INTO products_fts(rowid, name, brand, price) VALUES (new.id, new.name, new.brand, new.price); END;`);
  db.exec(`CREATE TRIGGER IF NOT EXISTS products_ad AFTER DELETE ON products BEGIN INSERT INTO products_fts(products_fts, rowid, name, brand, price) VALUES ('delete', old.id, old.name, old.brand, old.price); END;`);
  return db;
}

function insertWithTimestamp(
  db: Database,
  products: Product[],
  category: Category,
  timestamp: string,
): void {
  const stmt = db.prepare(
    `INSERT INTO products (name, url, image_url, price, rrp_price, brand, product_id, category, scraped_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  );
  const tx = db.transaction(() => {
    for (const p of products) {
      stmt.run(p.name, p.url, p.imageUrl, p.price, p.rrpPrice, p.brand, p.productId, category, timestamp);
    }
  });
  tx();
}

// --- Property 1: Product storage round-trip ---
// **Validates: Requirements 1.1, 1.2**

describe("Property 1: Product storage round-trip", () => {
  test("inserting products and querying them back returns identical field values (100 iterations)", () => {
    for (let i = 0; i < 100; i++) {
      const db = createTestDb();
      try {
        const count = 1 + Math.floor(Math.random() * 20);
        const products = randomProducts(count);
        const category = randomCategory();

        insertProducts(db, products, category);
        const result = queryProducts(db, { category, pageSize: count + 10 });

        // Total count matches
        expect(result.total).toBe(products.length);

        // All returned products share the same scrapedAt
        const timestamps = new Set(result.data.map((d) => d.scrapedAt));
        expect(timestamps.size).toBe(1);

        // Field-level round-trip: sort both by productId for stable comparison
        const sortedInput = [...products].sort((a, b) => a.productId.localeCompare(b.productId));
        const sortedOutput = [...result.data].sort((a, b) => a.productId.localeCompare(b.productId));

        for (let j = 0; j < sortedInput.length; j++) {
          const inp = sortedInput[j]!;
          const out = sortedOutput[j]!;
          expect(out.name).toBe(inp.name);
          expect(out.url).toBe(inp.url);
          expect(out.imageUrl).toBe(inp.imageUrl);
          expect(out.price).toBe(inp.price);
          expect(out.rrpPrice).toBe(inp.rrpPrice);
          expect(out.brand).toBe(inp.brand);
          expect(out.productId).toBe(inp.productId);
          expect(out.category).toBe(category);
        }
      } finally {
        db.close();
      }
    }
  });
});

// --- Property 2: Latest scrape session query ---
// **Validates: Requirements 1.3**

describe("Property 2: Latest scrape session query", () => {
  test("querying returns only products from the most recent scrape session (100 iterations)", () => {
    for (let i = 0; i < 100; i++) {
      const db = createTestDb();
      try {
        const category = randomCategory();
        const batch1Count = 1 + Math.floor(Math.random() * 10);
        const batch2Count = 1 + Math.floor(Math.random() * 10);
        const batch1 = randomProducts(batch1Count);
        const batch2 = randomProducts(batch2Count);

        const olderTimestamp = "2024-01-01T00:00:00.000Z";
        const newerTimestamp = "2024-01-02T00:00:00.000Z";

        insertWithTimestamp(db, batch1, category, olderTimestamp);
        insertWithTimestamp(db, batch2, category, newerTimestamp);

        const result = queryProducts(db, { category, pageSize: batch1Count + batch2Count + 10 });

        // Only latest session products returned
        expect(result.total).toBe(batch2.length);

        // All returned products have the newer timestamp
        for (const product of result.data) {
          expect(product.scrapedAt).toBe(newerTimestamp);
        }

        // None of batch1's products appear (check by productId)
        const batch1Ids = new Set(batch1.map((p) => p.productId));
        for (const product of result.data) {
          expect(batch1Ids.has(product.productId)).toBe(false);
        }
      } finally {
        db.close();
      }
    }
  });
});

// --- Property 6: Combined search and filter correctness ---
// **Validates: Requirements 6.1, 6.6**

describe("Property 6: Combined search and filter correctness", () => {
  test("every returned product satisfies ALL applied filter conditions (100 iterations)", () => {
    for (let i = 0; i < 100; i++) {
      const db = createTestDb();
      try {
        const category = randomCategory();
        const count = 10 + Math.floor(Math.random() * 41); // 10-50
        const products = randomProducts(count);
        const timestamp = "2024-06-01T00:00:00.000Z";

        insertWithTimestamp(db, products, category, timestamp);

        // Pick a random brand filter from the inserted products
        const useBrandFilter = Math.random() > 0.5;
        const brandFilter = useBrandFilter
          ? products[Math.floor(Math.random() * products.length)]!.brand
          : undefined;

        // Pick a random price range
        const usePriceFilter = Math.random() > 0.5;
        let minPrice: number | undefined;
        let maxPrice: number | undefined;
        if (usePriceFilter) {
          const prices = products.map((p) => parseFloat(p.price.replace("$", "")));
          const sortedPrices = prices.sort((a, b) => a - b);
          const lo = sortedPrices[Math.floor(Math.random() * sortedPrices.length)]!;
          const hi = sortedPrices[Math.floor(Math.random() * sortedPrices.length)]!;
          minPrice = Math.min(lo, hi);
          maxPrice = Math.max(lo, hi);
        }

        // Pick a random search term — use a prefix of a random product's name for FTS compatibility
        const useSearch = Math.random() > 0.5;
        let searchTerm: string | undefined;
        if (useSearch) {
          const srcProduct = products[Math.floor(Math.random() * products.length)]!;
          // FTS5 uses prefix matching; take first 3+ chars of the name as a search token
          const nameLen = srcProduct.name.length;
          const prefixLen = Math.min(3 + Math.floor(Math.random() * 5), nameLen);
          searchTerm = srcProduct.name.substring(0, prefixLen);
        }

        const result = queryProducts(db, {
          category,
          q: searchTerm,
          brand: brandFilter,
          minPrice,
          maxPrice,
          pageSize: count + 10,
        });

        // Verify correctness: every returned product satisfies ALL applied conditions
        for (const product of result.data) {
          // Category must match
          expect(product.category).toBe(category);

          // Brand filter: exact match
          if (brandFilter) {
            expect(product.brand).toBe(brandFilter);
          }

          // Price range filter: numeric price within bounds
          if (minPrice !== undefined || maxPrice !== undefined) {
            const numericPrice = parseFloat(product.price.replace("$", ""));
            if (minPrice !== undefined) {
              expect(numericPrice).toBeGreaterThanOrEqual(minPrice);
            }
            if (maxPrice !== undefined) {
              expect(numericPrice).toBeLessThanOrEqual(maxPrice);
            }
          }
        }

        // Result count should not exceed total inserted
        expect(result.total).toBeLessThanOrEqual(count);
      } finally {
        db.close();
      }
    }
  });
});


// --- DB unit tests ---

describe("DB unit tests", () => {
  test("queryProducts returns empty result for category with no data", () => {
    const db = createTestDb();
    try {
      const result = queryProducts(db, { category: "firearms" });
      expect(result.total).toBe(0);
      expect(result.data).toEqual([]);
      expect(result.totalPages).toBe(0);
    } finally {
      db.close();
    }
  });

  test("queryProducts handles page beyond total pages", () => {
    const db = createTestDb();
    try {
      const products = randomProducts(5);
      insertWithTimestamp(db, products, "firearms", "2024-01-01T00:00:00.000Z");

      const result = queryProducts(db, { category: "firearms", page: 100 });
      expect(result.data).toEqual([]);
      expect(result.total).toBe(5);
      expect(result.totalPages).toBe(1);
    } finally {
      db.close();
    }
  });

  test("queryProducts handles page=1 with default pageSize", () => {
    const db = createTestDb();
    try {
      const products = randomProducts(25);
      insertWithTimestamp(db, products, "firearms", "2024-01-01T00:00:00.000Z");

      const result = queryProducts(db, { category: "firearms", page: 1 });
      expect(result.data.length).toBe(20);
      expect(result.total).toBe(25);
      expect(result.totalPages).toBe(2);
    } finally {
      db.close();
    }
  });

  test("getBrands returns distinct sorted brands", () => {
    const db = createTestDb();
    try {
      const brands = ["Zebra", "Alpha", "Alpha", "Bravo", "Zebra"];
      const products = brands.map((brand, i) => ({
        name: `Product ${i}`,
        url: `https://example.com/${i}`,
        imageUrl: `https://example.com/${i}.jpg`,
        price: "$10.00",
        rrpPrice: "$15.00",
        brand,
        productId: String(i),
      }));
      insertWithTimestamp(db, products, "firearms", "2024-01-01T00:00:00.000Z");

      const result = getBrands(db, "firearms");
      expect(result).toEqual(["Alpha", "Bravo", "Zebra"]);
    } finally {
      db.close();
    }
  });

  test("getLatestScrapedAt returns null when no data exists", () => {
    const db = createTestDb();
    try {
      const result = getLatestScrapedAt(db, "firearms");
      expect(result).toBeNull();
    } finally {
      db.close();
    }
  });

  test("getLatestScrapedAt returns the most recent timestamp", () => {
    const db = createTestDb();
    try {
      const batch1 = randomProducts(3);
      const batch2 = randomProducts(3);
      insertWithTimestamp(db, batch1, "firearms", "2024-01-01T00:00:00.000Z");
      insertWithTimestamp(db, batch2, "firearms", "2024-06-15T12:00:00.000Z");

      const result = getLatestScrapedAt(db, "firearms");
      expect(result).toBe("2024-06-15T12:00:00.000Z");
    } finally {
      db.close();
    }
  });
});
