import { useState, useEffect, useCallback } from "react";
import { fetchProducts, type Category, type DbProduct } from "@/lib/api";

interface Filters {
  q?: string;
  brand?: string;
  minPrice?: number;
  maxPrice?: number;
}

export function useProducts(category: Category, filters: Filters) {
  const [products, setProducts] = useState<DbProduct[]>([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(0);
  const [total, setTotal] = useState(0);
  const [scrapedAt, setScrapedAt] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const load = useCallback(
    async (p: number) => {
      setLoading(true);
      try {
        const result = await fetchProducts({
          category,
          page: p,
          ...filters,
        });
        setProducts(result.data);
        setTotalPages(result.totalPages);
        setTotal(result.total);
        setScrapedAt(result.scrapedAt);
      } catch {
        // API unreachable
      } finally {
        setLoading(false);
      }
    },
    [category, filters.q, filters.brand, filters.minPrice, filters.maxPrice]
  );

  // Reset page to 1 when category or filters change
  useEffect(() => {
    setPage(1);
  }, [category, filters.q, filters.brand, filters.minPrice, filters.maxPrice]);

  // Fetch products when load function or page changes
  useEffect(() => {
    load(page);
  }, [load, page]);

  const refetch = useCallback(() => load(page), [load, page]);

  return {
    products,
    page,
    totalPages,
    total,
    scrapedAt,
    loading,
    setPage,
    refetch,
  };
}
