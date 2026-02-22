export type Category = "firearms" | "accessories" | "ammo";

export interface Product {
  name: string;
  url: string;
  imageUrl: string;
  price: string;
  rrpPrice: string;
  brand: string;
  productId: string;
}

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
  scrapedAt: string; // ISO 8601 timestamp
}

export interface ProductQuery {
  category: Category;
  q?: string;
  brand?: string;
  minPrice?: number;
  maxPrice?: number;
  page?: number;
  pageSize?: number;
}

export interface PaginatedResult<T> {
  data: T[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export interface ScrapeOptions {
  category: Category;
  maxPage?: number;
  onProgress?: (count: number) => void;
}

export interface ScrapeState {
  active: boolean;
  category: Category | null;
  productCount: number;
}
