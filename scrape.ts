import { parse } from "node-html-parser";

const SECTIONS: Record<string, { url: string; file: string }> = {
  "1": { url: "https://totalimpactguns.com/firearms/", file: "firearms.json" },
  "2": { url: "https://totalimpactguns.com/firearm-accessories/", file: "accessories.json" },
  "3": { url: "https://totalimpactguns.com/ammo/", file: "ammo.json" },
};

const DELAY_MS = 1000;

interface Product {
  name: string;
  url: string;
  imageUrl: string;
  price: string;
  rrpPrice: string;
  brand: string;
  productId: string;
}

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function decodeEntities(text: string): string {
  return text
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#039;/g, "'")
    .trim();
}

function parseProducts(html: string): Product[] {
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

async function scrapeSection(baseUrl: string, outputFile: string, maxPage: number | null) {
  const allProducts: Product[] = [];
  let page = 1;

  while (true) {
    if (maxPage && page > maxPage) {
      console.log(`Reached page limit (${maxPage}) — done.`);
      break;
    }

    const url = `${baseUrl}?page=${page}`;
    console.log(`Fetching page ${page}${maxPage ? `/${maxPage}` : ""}...`);

    const res = await fetch(url);

    if (res.status === 404) {
      console.log(`Page ${page} returned 404 — done.`);
      break;
    }

    if (!res.ok) {
      console.error(`Page ${page} returned ${res.status}, stopping.`);
      break;
    }

    const html = await res.text();
    const products = parseProducts(html);

    if (products.length === 0) {
      console.log(`Page ${page} had no products — done.`);
      break;
    }

    allProducts.push(...products);
    console.log(`  Found ${products.length} products (total: ${allProducts.length})`);

    page++;
    await sleep(DELAY_MS);
  }

  await Bun.write(outputFile, JSON.stringify(allProducts, null, 2));
  console.log(`\nSaved ${allProducts.length} products to ${outputFile}`);
}

async function main() {
  const prompt = (msg: string) =>
    new Promise<string>((resolve) => {
      process.stdout.write(msg);
      process.stdin.once("data", (data) => resolve(data.toString().trim()));
    });

  console.log("What would you like to scrape?\n");
  console.log("  1) Firearms");
  console.log("  2) Accessories");
  console.log("  3) Ammo\n");

  const input = await prompt("Enter choice (1/2/3): ");

  const section = SECTIONS[input];

  if (!section) {
    console.error("Invalid choice. Please enter 1, 2, or 3.");
    process.exit(1);
  }

  const maxInput = await prompt("Max page number (leave blank for all): ");
  const maxPage = maxInput ? parseInt(maxInput, 10) : null;

  if (maxPage !== null && (isNaN(maxPage) || maxPage < 1)) {
    console.error("Invalid page number.");
    process.exit(1);
  }

  console.log(`\nScraping ${section.file.replace(".json", "")}${maxPage ? ` (up to page ${maxPage})` : ""}...\n`);
  await scrapeSection(section.url, section.file, maxPage);
  process.exit(0);
}

main();
