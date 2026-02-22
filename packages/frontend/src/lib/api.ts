import type {
  Category,
  DbProduct,
  PaginatedResult,
  ProductQuery,
  ScrapeState,
} from "@total-impact/shared";

export type { Category, DbProduct } from "@total-impact/shared";

const API_BASE = "http://localhost:3001/api";

export type PaginatedProductResult = PaginatedResult<DbProduct> & {
  scrapedAt: string | null;
};

export async function fetchProducts(
  params: ProductQuery
): Promise<PaginatedProductResult> {
  const searchParams = new URLSearchParams();
  if (params.q) searchParams.set("q", params.q);
  if (params.brand) searchParams.set("brand", params.brand);
  if (params.minPrice !== undefined)
    searchParams.set("minPrice", String(params.minPrice));
  if (params.maxPrice !== undefined)
    searchParams.set("maxPrice", String(params.maxPrice));
  if (params.page !== undefined)
    searchParams.set("page", String(params.page));
  if (params.pageSize !== undefined)
    searchParams.set("pageSize", String(params.pageSize));

  const qs = searchParams.toString();
  const url = `${API_BASE}/products/${params.category}${qs ? `?${qs}` : ""}`;
  const res = await fetch(url);
  return res.json();
}

export async function triggerScrape(
  category: Category,
  maxPage?: number
): Promise<{ message: string }> {
  const res = await fetch(`${API_BASE}/scrape/${category}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ maxPage }),
  });
  return res.json();
}

export async function fetchScrapeStatus(
  category: Category
): Promise<ScrapeState> {
  const res = await fetch(`${API_BASE}/scrape/${category}/status`);
  return res.json();
}

export async function fetchBrands(category: Category): Promise<string[]> {
  const res = await fetch(`${API_BASE}/brands/${category}`);
  return res.json();
}
