const API_BASE = "http://localhost:3001/api";

export type Category = "firearms" | "accessories" | "ammo";

export interface DbProduct {
  id: number;
  name: string;
  url: string;
  imageUrl: string;
  price: string;
  rrpPrice: string;
  brand: string;
  productId: string;
  category: Category;
  scrapedAt: string;
}

export interface PaginatedResult {
  data: DbProduct[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
  scrapedAt: string | null;
}

export interface ScrapeStatus {
  active: boolean;
  category: Category | null;
  productCount: number;
}

export interface ProductQueryParams {
  category: Category;
  q?: string;
  brand?: string;
  minPrice?: number;
  maxPrice?: number;
  page?: number;
  pageSize?: number;
}

export async function fetchProducts(
  params: ProductQueryParams
): Promise<PaginatedResult> {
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
): Promise<ScrapeStatus> {
  const res = await fetch(`${API_BASE}/scrape/${category}/status`);
  return res.json();
}

export async function fetchBrands(category: Category): Promise<string[]> {
  const res = await fetch(`${API_BASE}/brands/${category}`);
  return res.json();
}
