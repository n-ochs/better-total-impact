import { useState, useEffect, useCallback, useMemo } from "react";
import { CategoryTabs } from "@/components/CategoryTabs";
import { SearchBar } from "@/components/SearchBar";
import { Filters } from "@/components/Filters";
import { ScrapeControl } from "@/components/ScrapeControl";
import { ProductList } from "@/components/ProductList";
import { Pagination } from "@/components/Pagination";
import { useProducts } from "@/hooks/useProducts";
import { useScrape } from "@/hooks/useScrape";
import { fetchBrands, type Category } from "@/lib/api";

function App() {
  const [category, setCategory] = useState<Category>("firearms");
  const [search, setSearch] = useState("");
  const [selectedBrand, setSelectedBrand] = useState("__all__");
  const [minPrice, setMinPrice] = useState("");
  const [maxPrice, setMaxPrice] = useState("");
  const [brands, setBrands] = useState<string[]>([]);

  const filters = useMemo(
    () => ({
      q: search || undefined,
      brand: selectedBrand !== "__all__" ? selectedBrand : undefined,
      minPrice: minPrice ? Number(minPrice) : undefined,
      maxPrice: maxPrice ? Number(maxPrice) : undefined,
    }),
    [search, selectedBrand, minPrice, maxPrice]
  );

  const {
    products,
    page,
    totalPages,
    total,
    scrapedAt,
    loading,
    setPage,
    refetch,
  } = useProducts(category, filters);

  const onScrapeComplete = useCallback(() => {
    refetch();
    fetchBrands(category).then(setBrands).catch(() => {});
  }, [refetch, category]);

  const { scraping, productCount, startScrape } = useScrape(
    category,
    onScrapeComplete
  );

  // Load brands when category changes
  useEffect(() => {
    fetchBrands(category).then(setBrands).catch(() => {});
  }, [category]);

  // Reset filters when category changes
  useEffect(() => {
    setSearch("");
    setSelectedBrand("__all__");
    setMinPrice("");
    setMaxPrice("");
  }, [category]);

  const handleCategoryChange = (cat: Category) => {
    setCategory(cat);
  };

  const isEmpty = !loading && !scraping && products.length === 0 && total === 0;

  return (
    <div className="min-h-screen bg-background">
      <div className="container mx-auto px-4 py-6 max-w-7xl">
        <h1 className="text-2xl font-bold mb-4">Total Impact Guns</h1>

        <div className="flex items-center gap-4 mb-4">
          <CategoryTabs
            category={category}
            onCategoryChange={handleCategoryChange}
            disabled={scraping}
          />
          {scrapedAt && (
            <span className="text-sm text-muted-foreground">
              Last scraped: {new Date(scrapedAt).toLocaleString()}
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-3 mb-4">
          <ScrapeControl
            onScrape={startScrape}
            scraping={scraping}
            productCount={productCount}
          />
        </div>

        <div className="flex flex-wrap items-center gap-3 mb-6">
          <SearchBar
            value={search}
            onChange={setSearch}
            disabled={scraping}
          />
          <Filters
            brands={brands}
            selectedBrand={selectedBrand}
            onBrandChange={setSelectedBrand}
            minPrice={minPrice}
            maxPrice={maxPrice}
            onMinPriceChange={setMinPrice}
            onMaxPriceChange={setMaxPrice}
            disabled={scraping}
          />
        </div>

        {isEmpty ? (
          <div className="text-center py-16 text-muted-foreground">
            <p className="text-lg">No data available.</p>
            <p className="text-sm mt-1">
              Click Refetch to scrape products.
            </p>
          </div>
        ) : (
          <>
            <ProductList products={products} />
            <Pagination
              page={page}
              totalPages={totalPages}
              onPageChange={setPage}
              disabled={scraping}
            />
          </>
        )}
      </div>
    </div>
  );
}

export default App;
