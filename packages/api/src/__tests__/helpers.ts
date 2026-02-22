import type { Product, Category } from "../types";

const CATEGORIES: Category[] = ["firearms", "accessories", "ammo"];
const CHARS = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";

export function randomString(length: number): string {
  let result = "";
  for (let i = 0; i < length; i++) {
    result += CHARS[Math.floor(Math.random() * CHARS.length)];
  }
  return result;
}

export function randomPrice(): string {
  const dollars = Math.floor(Math.random() * 5000) + 1;
  const cents = Math.floor(Math.random() * 100);
  return `$${dollars}.${cents.toString().padStart(2, "0")}`;
}

export function randomProduct(): Product {
  return {
    name: randomString(10 + Math.floor(Math.random() * 20)),
    url: `https://totalimpactguns.com/product/${randomString(8)}/`,
    imageUrl: `https://cdn.example.com/${randomString(8)}.jpg`,
    price: randomPrice(),
    rrpPrice: randomPrice(),
    brand: randomString(5 + Math.floor(Math.random() * 10)),
    productId: String(Math.floor(Math.random() * 1000000)),
  };
}

export function randomProducts(count: number): Product[] {
  return Array.from({ length: count }, () => randomProduct());
}

export function randomCategory(): Category {
  return CATEGORIES[Math.floor(Math.random() * CATEGORIES.length)]!;
}
