import { describe, test, expect, beforeEach, afterEach } from "bun:test";
import type { Product, Category } from "../types";
import { randomProduct, randomProducts, randomCategory } from "./helpers";
import { scrapeCategory, parseProducts } from "../scraper";

// --- HTML generation helper ---

function productToHtml(p: Product): string {
  // Escape HTML entities in product fields to avoid breaking the HTML structure
  const esc = (s: string) =>
    s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  return `<li class="product">
    <h4 class="card-title"><a href="${esc(p.url)}">${esc(p.name)}</a></h4>
    <img class="card-image" data-src="${esc(p.imageUrl)}" />
    <span data-product-price-without-tax>${esc(p.price)}</span>
    <span data-product-rrp-without-tax>${esc(p.rrpPrice)}</span>
    <p class="brand-name">${esc(p.brand)}</p>
    <a class="quickview" data-product-id="${esc(p.productId)}"></a>
  </li>`;
}

function makeProductHtml(products: Product[]): string {
  return `<html><body><ul>${products.map(productToHtml).join("")}</ul></body></html>`;
}

// --- Mock infrastructure ---

const originalFetch = globalThis.fetch;
const originalSetTimeout = globalThis.setTimeout;

beforeEach(() => {
  // Make sleep() instant by calling the callback synchronously
  (globalThis as any).setTimeout = (fn: Function) => {
    fn();
    return 0;
  };
});

afterEach(() => {
  globalThis.fetch = originalFetch;
  globalThis.setTimeout = originalSetTimeout;
});

type StopReason = "404" | "non-200" | "empty";

function randomStopReason(): StopReason {
  const reasons: StopReason[] = ["404", "non-200", "empty"];
  return reasons[Math.floor(Math.random() * reasons.length)]!;
}

/**
 * Creates a mock fetch that serves `pages` of products, then returns a
 * termination response on the next page based on `stopReason`.
 * Tracks all fetched URLs for assertion.
 */
function setupMockFetch(
  pages: Product[][],
  stopReason: StopReason,
): { fetchedUrls: string[] } {
  const fetchedUrls: string[] = [];

  globalThis.fetch = (async (input: string | URL | Request) => {
    const url = typeof input === "string" ? input : input.toString();
    fetchedUrls.push(url);

    // Extract page number from URL (?page=N)
    const match = url.match(/[?&]page=(\d+)/);
    const pageNum = match ? parseInt(match[1]!, 10) : 1;
    const pageIndex = pageNum - 1;

    // Serve product pages
    if (pageIndex < pages.length) {
      const html = makeProductHtml(pages[pageIndex]!);
      return new Response(html, { status: 200 });
    }

    // Termination page
    switch (stopReason) {
      case "404":
        return new Response("Not Found", { status: 404 });
      case "non-200":
        return new Response("Server Error", { status: 500 });
      case "empty":
        return new Response(makeProductHtml([]), { status: 200 });
    }
  }) as typeof fetch;

  return { fetchedUrls };
}


// --- Property 3: Scraper stop condition ---
// **Validates: Requirements 2.3, 2.4**

describe("Property 3: Scraper stop condition", () => {
  test("scraper returns exactly the products before the termination page and fetches no pages after it (100 iterations)", async () => {
    for (let i = 0; i < 100; i++) {
      const category = randomCategory();
      const numGoodPages = 1 + Math.floor(Math.random() * 4); // 1-4 good pages
      const pages: Product[][] = [];
      const expectedProducts: Product[] = [];

      for (let p = 0; p < numGoodPages; p++) {
        const count = 1 + Math.floor(Math.random() * 10); // 1-10 products per page
        const pageProducts = randomProducts(count);
        pages.push(pageProducts);
        expectedProducts.push(...pageProducts);
      }

      const stopReason = randomStopReason();
      const { fetchedUrls } = setupMockFetch(pages, stopReason);

      const result = await scrapeCategory({ category });

      // Should return exactly the products from all good pages
      expect(result.length).toBe(expectedProducts.length);

      // Verify product data matches (compare by productId since order is preserved)
      for (let j = 0; j < expectedProducts.length; j++) {
        expect(result[j]!.productId).toBe(expectedProducts[j]!.productId);
        expect(result[j]!.name).toBe(expectedProducts[j]!.name);
        expect(result[j]!.price).toBe(expectedProducts[j]!.price);
        expect(result[j]!.brand).toBe(expectedProducts[j]!.brand);
      }

      // Should have fetched exactly numGoodPages + 1 (the termination page)
      expect(fetchedUrls.length).toBe(numGoodPages + 1);

      // No pages beyond the termination page should have been fetched
      const maxPageFetched = fetchedUrls.reduce((max, url) => {
        const m = url.match(/[?&]page=(\d+)/);
        return m ? Math.max(max, parseInt(m[1]!, 10)) : max;
      }, 0);
      expect(maxPageFetched).toBe(numGoodPages + 1);
    }
  });
});

// --- Property 4: Progress callback monotonicity ---
// **Validates: Requirements 2.5**

describe("Property 4: Progress callback monotonicity", () => {
  test("progress callback reports strictly non-decreasing cumulative product counts (100 iterations)", async () => {
    for (let i = 0; i < 100; i++) {
      const category = randomCategory();
      const numPages = 1 + Math.floor(Math.random() * 5); // 1-5 pages
      const pages: Product[][] = [];
      const expectedCumulativeCounts: number[] = [];
      let cumulative = 0;

      for (let p = 0; p < numPages; p++) {
        const count = 1 + Math.floor(Math.random() * 10); // 1-10 products per page
        const pageProducts = randomProducts(count);
        pages.push(pageProducts);
        cumulative += count;
        expectedCumulativeCounts.push(cumulative);
      }

      // After all good pages, return empty to stop
      setupMockFetch(pages, "empty");

      const progressValues: number[] = [];
      await scrapeCategory({
        category,
        onProgress: (count) => progressValues.push(count),
      });

      // Progress callback should be called exactly once per successful page
      expect(progressValues.length).toBe(numPages);

      // Values should be strictly non-decreasing
      for (let j = 1; j < progressValues.length; j++) {
        expect(progressValues[j]!).toBeGreaterThanOrEqual(progressValues[j - 1]!);
      }

      // Each value should equal the cumulative product count
      for (let j = 0; j < progressValues.length; j++) {
        expect(progressValues[j]).toBe(expectedCumulativeCounts[j]);
      }
    }
  });
});


// --- Unit Tests: parseProducts ---

describe("parseProducts unit tests", () => {
  test("parses a known HTML fixture with multiple products", () => {
    const html = `
      <html><body><ul>
        <li class="product">
          <h4 class="card-title"><a href="https://example.com/product-1">Product One</a></h4>
          <img class="card-image" data-src="https://img.example.com/1.jpg" />
          <span data-product-price-without-tax>$19.99</span>
          <span data-product-rrp-without-tax>$24.99</span>
          <p class="brand-name">BrandA</p>
          <a class="quickview" data-product-id="101"></a>
        </li>
        <li class="product">
          <h4 class="card-title"><a href="https://example.com/product-2">Product Two</a></h4>
          <img class="card-image" data-src="https://img.example.com/2.jpg" />
          <span data-product-price-without-tax>$9.50</span>
          <span data-product-rrp-without-tax>$12.00</span>
          <p class="brand-name">BrandB</p>
          <a class="quickview" data-product-id="202"></a>
        </li>
        <li class="product">
          <h4 class="card-title"><a href="https://example.com/product-3">Product Three</a></h4>
          <img class="card-image" data-src="https://img.example.com/3.jpg" />
          <span data-product-price-without-tax>$150.00</span>
          <span data-product-rrp-without-tax>$175.00</span>
          <p class="brand-name">BrandC</p>
          <a class="quickview" data-product-id="303"></a>
        </li>
      </ul></body></html>
    `;

    const products = parseProducts(html);

    expect(products).toHaveLength(3);

    expect(products[0]).toEqual({
      name: "Product One",
      url: "https://example.com/product-1",
      imageUrl: "https://img.example.com/1.jpg",
      price: "$19.99",
      rrpPrice: "$24.99",
      brand: "BrandA",
      productId: "101",
    });

    expect(products[1]).toEqual({
      name: "Product Two",
      url: "https://example.com/product-2",
      imageUrl: "https://img.example.com/2.jpg",
      price: "$9.50",
      rrpPrice: "$12.00",
      brand: "BrandB",
      productId: "202",
    });

    expect(products[2]).toEqual({
      name: "Product Three",
      url: "https://example.com/product-3",
      imageUrl: "https://img.example.com/3.jpg",
      price: "$150.00",
      rrpPrice: "$175.00",
      brand: "BrandC",
      productId: "303",
    });
  });

  test("returns empty array for empty HTML", () => {
    const products = parseProducts("");
    expect(products).toEqual([]);
  });

  test("returns empty array for HTML with no product elements", () => {
    const products = parseProducts("<html><body><p>Hello</p></body></html>");
    expect(products).toEqual([]);
  });

  test("handles malformed HTML gracefully", () => {
    const malformedHtml = `<li class="product"><h4 class="card-title">`;
    // Should not throw — returns an array (possibly with empty/partial fields)
    const products = parseProducts(malformedHtml);
    expect(Array.isArray(products)).toBe(true);
  });

  test("handles missing selectors", () => {
    const html = `
      <html><body>
        <li class="product">
          <h4 class="card-title"><a href="https://example.com/item">Some Item</a></h4>
        </li>
      </body></html>
    `;

    const products = parseProducts(html);

    expect(products).toHaveLength(1);
    expect(products[0]!.name).toBe("Some Item");
    expect(products[0]!.url).toBe("https://example.com/item");
    // Missing selectors should default to empty strings
    expect(products[0]!.imageUrl).toBe("");
    expect(products[0]!.price).toBe("");
    expect(products[0]!.rrpPrice).toBe("");
    expect(products[0]!.brand).toBe("");
    expect(products[0]!.productId).toBe("");
  });

  test("decodes HTML entities in product names", () => {
    const html = `
      <html><body>
        <li class="product">
          <h4 class="card-title"><a href="/test">Smith &amp; Wesson &lt;M&amp;P&gt; 9mm &quot;Pro&quot; Series &#039;24</a></h4>
          <img class="card-image" data-src="/img.jpg" />
          <span data-product-price-without-tax>$499.99</span>
          <span data-product-rrp-without-tax>$549.99</span>
          <p class="brand-name">S&amp;W</p>
          <a class="quickview" data-product-id="999"></a>
        </li>
      </body></html>
    `;

    const products = parseProducts(html);

    expect(products).toHaveLength(1);
    expect(products[0]!.name).toBe('Smith & Wesson <M&P> 9mm "Pro" Series \'24');
  });
});
