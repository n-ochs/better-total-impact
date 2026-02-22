import { Database } from "bun:sqlite";
import type { Product, Category, DbProduct, ProductQuery, PaginatedResult } from "./types";

export function initDb(): Database {
  const db = new Database("products.db");
  db.exec("PRAGMA journal_mode = WAL;");

  db.exec(`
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
  `);

  db.exec(`CREATE INDEX IF NOT EXISTS idx_products_category ON products(category);`);
  db.exec(`CREATE INDEX IF NOT EXISTS idx_products_brand ON products(category, brand);`);
  db.exec(`CREATE INDEX IF NOT EXISTS idx_products_scraped_at ON products(category, scraped_at);`);

  db.exec(`
    CREATE VIRTUAL TABLE IF NOT EXISTS products_fts USING fts5(
      name, brand, price,
      content='products',
      content_rowid='id'
    );
  `);

  db.exec(`
    CREATE TRIGGER IF NOT EXISTS products_ai AFTER INSERT ON products BEGIN
      INSERT INTO products_fts(rowid, name, brand, price) VALUES (new.id, new.name, new.brand, new.price);
    END;
  `);

  db.exec(`
    CREATE TRIGGER IF NOT EXISTS products_ad AFTER DELETE ON products BEGIN
      INSERT INTO products_fts(products_fts, rowid, name, brand, price) VALUES ('delete', old.id, old.name, old.brand, old.price);
    END;
  `);

  return db;
}

export function insertProducts(db: Database, products: Product[], category: Category): void {
  const scrapedAt = new Date().toISOString();
  const stmt = db.prepare(`
    INSERT INTO products (name, url, image_url, price, rrp_price, brand, product_id, category, scraped_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const transaction = db.transaction(() => {
    for (const p of products) {
      stmt.run(p.name, p.url, p.imageUrl, p.price, p.rrpPrice, p.brand, p.productId, category, scrapedAt);
    }
  });

  transaction();
}

export function queryProducts(db: Database, query: ProductQuery): PaginatedResult<DbProduct> {
  const page = query.page ?? 1;
  const pageSize = query.pageSize ?? 20;
  const offset = (page - 1) * pageSize;

  const conditions: string[] = [
    "products.category = ?",
    "products.scraped_at = (SELECT MAX(scraped_at) FROM products WHERE category = ?)",
  ];
  const params: (string | number)[] = [query.category, query.category];

  let fromClause = "FROM products";

  if (query.q) {
    fromClause = "FROM products INNER JOIN products_fts ON products.id = products_fts.rowid";
    conditions.push("products_fts MATCH ?");
    params.push(query.q);
  }

  if (query.brand) {
    conditions.push("products.brand = ?");
    params.push(query.brand);
  }

  if (query.minPrice !== undefined && query.maxPrice !== undefined) {
    conditions.push("CAST(REPLACE(products.price, '$', '') AS REAL) BETWEEN ? AND ?");
    params.push(query.minPrice, query.maxPrice);
  } else if (query.minPrice !== undefined) {
    conditions.push("CAST(REPLACE(products.price, '$', '') AS REAL) >= ?");
    params.push(query.minPrice);
  } else if (query.maxPrice !== undefined) {
    conditions.push("CAST(REPLACE(products.price, '$', '') AS REAL) <= ?");
    params.push(query.maxPrice);
  }

  const whereClause = "WHERE " + conditions.join(" AND ");

  const countSql = `SELECT COUNT(*) as total ${fromClause} ${whereClause}`;
  const countResult = db.prepare(countSql).get(...params) as { total: number };
  const total = countResult.total;

  const dataSql = `SELECT products.* ${fromClause} ${whereClause} LIMIT ? OFFSET ?`;
  const rows = db.prepare(dataSql).all(...params, pageSize, offset) as Array<{
    id: number;
    name: string;
    url: string;
    image_url: string;
    price: string;
    rrp_price: string;
    brand: string;
    product_id: string;
    category: string;
    scraped_at: string;
  }>;

  const data: DbProduct[] = rows.map((row) => ({
    id: row.id,
    name: row.name,
    url: row.url,
    imageUrl: row.image_url,
    price: row.price,
    rrpPrice: row.rrp_price,
    brand: row.brand,
    productId: row.product_id,
    category: row.category as Category,
    scrapedAt: row.scraped_at,
  }));

  return {
    data,
    total,
    page,
    pageSize,
    totalPages: Math.ceil(total / pageSize),
  };
}

export function getBrands(db: Database, category: Category): string[] {
  const rows = db
    .prepare(
      `SELECT DISTINCT brand FROM products
       WHERE category = ?
       AND scraped_at = (SELECT MAX(scraped_at) FROM products WHERE category = ?)
       ORDER BY brand ASC`
    )
    .all(category, category) as Array<{ brand: string }>;

  return rows.map((r) => r.brand);
}

export function getLatestScrapedAt(db: Database, category: Category): string | null {
  const row = db
    .prepare("SELECT MAX(scraped_at) as latest FROM products WHERE category = ?")
    .get(category) as { latest: string | null } | null;

  return row?.latest ?? null;
}
