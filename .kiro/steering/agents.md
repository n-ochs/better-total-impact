---
inclusion: auto
---

# Total Impact Guns Scraper — Agent Context

## What This Project Does

This project scrapes product listings from [totalimpactguns.com](https://totalimpactguns.com) because the site's built-in search is terrible. The scraped data is stored locally as JSON files so it can be searched, filtered, and analyzed easily.

## Source Website

- Firearms: https://totalimpactguns.com/firearms/
- Accessories: https://totalimpactguns.com/firearm-accessories/
- Ammo: https://totalimpactguns.com/ammo/

## Tech Stack

- Runtime: Bun
- Language: TypeScript
- HTML parsing: node-html-parser
- No headless browser needed — pages are server-rendered

## Data Files

Scraped data lives in the project root as JSON files (gitignored):

- `ammo.json` — ammunition products
- `firearms.json` — firearm products
- `accessories.json` — firearm accessory products

## Product Schema

Each product object has these fields:

```typescript
interface Product {
  name: string;       // product name
  url: string;        // full product page URL
  imageUrl: string;   // product image URL
  price: string;      // current price (e.g. "$13.99")
  rrpPrice: string;   // recommended retail price, may be empty
  brand: string;      // brand name
  productId: string;  // BigCommerce product ID
}
```

## How to Search the Data

When asked to find products, read the relevant JSON file and filter by the user's criteria. Use `bun -e` for quick inline scripts.

### Find by caliber/type

```bash
bun -e '
const data = JSON.parse(await Bun.file("ammo.json").text());
const results = data.filter(p => p.name.toLowerCase().includes("9mm"));
results.forEach(p => console.log(`${p.name} — ${p.price}`));
'
```

### Find by brand

```bash
bun -e '
const data = JSON.parse(await Bun.file("firearms.json").text());
const results = data.filter(p => p.brand.toLowerCase().includes("smith"));
results.forEach(p => console.log(`${p.name} — ${p.price}`));
'
```

### Find by price range

Prices are stored as strings like "$13.99", so parse them for numeric comparison:

```bash
bun -e '
const data = JSON.parse(await Bun.file("ammo.json").text());
const results = data.filter(p => {
  const price = parseFloat(p.price.replace("$", ""));
  return price > 0 && price <= 15;
});
results.forEach(p => console.log(`${p.name} — ${p.price}`));
'
```

### Exclude self-defense ammo (find range ammo)

```bash
bun -e '
const data = JSON.parse(await Bun.file("ammo.json").text());
const defenseWords = ["hollow point","jhp","defense","hst","gold dot","v-crown","pdx1","guardian","punch","hydra-shok","hydra shok"];
const results = data.filter(p => {
  const n = p.name.toLowerCase();
  return n.includes("9mm") && !defenseWords.some(w => n.includes(w));
});
results.forEach(p => console.log(`${p.name} — ${p.price}`));
'
```

## Notes for Agents

- Always check if the JSON file exists before trying to read it. If it doesn't, tell the user to run `bun run scrape.ts` first.
- When presenting results, include the product name, price, and URL at minimum.
- Prices are strings with a `$` prefix. Parse with `parseFloat(price.replace("$", ""))` for comparisons.
- The `rrpPrice` field may be empty if the product has no listed RRP.
- The scraper uses a 1-second delay between page fetches. Don't modify this without the user asking.
