import { parse } from "node-html-parser";
import type { Product, Category, ScrapeOptions } from "./types";

export const CATEGORY_URLS: Record<Category, string> = {
  firearms: "https://totalimpactguns.com/firearms/",
  accessories: "https://totalimpactguns.com/firearm-accessories/",
  ammo: "https://totalimpactguns.com/ammo/",
};

export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function decodeEntities(text: string): string {
  return text
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#039;/g, "'")
    .trim();
}

export function parseProducts(html: string): Product[] {
  const root = parse(html);
  const items = root.querySelectorAll("li.product");
  const products: Product[] = [];

  for (const item of items) {
    const titleLink = item.querySelector("h4.card-title a");
    const name = decodeEntities(titleLink?.textContent ?? "");
    const productUrl = titleLink?.getAttribute("href") ?? "";

    const img = item.querySelector("img.card-image");
    const imageUrl = img?.getAttribute("data-src") ?? img?.getAttribute("src") ?? "";

    const priceEl = item.querySelector("span[data-product-price-without-tax]");
    const price = priceEl?.textContent?.trim() ?? "";

    const rrpEl = item.querySelector("span[data-product-rrp-without-tax]");
    const rrpPrice = rrpEl?.textContent?.trim() ?? "";

    const brandEl = item.querySelector("p.brand-name");
    const brand = brandEl?.textContent?.trim() ?? "";

    const quickviewBtn = item.querySelector("a.quickview");
    const productId = quickviewBtn?.getAttribute("data-product-id") ?? "";

    products.push({ name, url: productUrl, imageUrl, price, rrpPrice, brand, productId });
  }

  return products;
}

export async function scrapeCategory(options: ScrapeOptions): Promise<Product[]> {
  const baseUrl = CATEGORY_URLS[options.category];
  const allProducts: Product[] = [];
  let page = 1;

  while (true) {
    if (options.maxPage != null && page > options.maxPage) {
      break;
    }

    const url = `${baseUrl}?page=${page}`;

    let res: Response;
    try {
      res = await fetch(url);
    } catch {
      // Network error — stop and return what we have
      break;
    }

    if (res.status === 404 || !res.ok) {
      break;
    }

    const html = await res.text();
    const products = parseProducts(html);

    if (products.length === 0) {
      break;
    }

    allProducts.push(...products);
    options.onProgress?.(allProducts.length);

    page++;
    await sleep(1000);
  }

  return allProducts;
}

