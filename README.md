# Total Impact Guns Scraper

The search on [totalimpactguns.com](https://totalimpactguns.com) is pretty rough, so this script scrapes their product catalog into local JSON files you can actually search through.

## Requirements

- [Bun](https://bun.sh)

## Setup

```bash
bun install
```

## Usage

```bash
bun run scrape.ts
```

You'll be prompted to pick a section (firearms, accessories, or ammo) and optionally set a max page number. The script fetches pages with a 1-second delay until it hits a 404 or your page limit, then writes the results to a JSON file (`firearms.json`, `accessories.json`, or `ammo.json`).

## Output Format

Each product is a JSON object:

```json
{
  "name": "Magtech 9mm 115 Grain FMJ - 50 Rounds",
  "url": "https://totalimpactguns.com/...",
  "imageUrl": "https://cdn11.bigcommerce.com/...",
  "price": "$13.99",
  "rrpPrice": "$18.95",
  "brand": "Magtech",
  "productId": "121218"
}
```
