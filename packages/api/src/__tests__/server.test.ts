import { describe, test, expect, afterAll, beforeEach } from "bun:test";
import { scrapeStates, server } from "../server";
import { randomCategory } from "./helpers";

afterAll(() => {
  server.stop();
});

// Clean up scrape states before each test
beforeEach(() => {
  for (const key of Object.keys(scrapeStates)) {
    delete scrapeStates[key];
  }
});

// --- Property 5: Concurrent scrape rejection ---
// **Validates: Requirements 3.4**

describe("Property 5: Concurrent scrape rejection", () => {
  test("a second scrape request for the same category is rejected with 409 while the first is active (100 iterations)", async () => {
    for (let i = 0; i < 100; i++) {
      const category = randomCategory();
      const originalProductCount = Math.floor(Math.random() * 100);

      // Simulate an active scrape
      scrapeStates[category] = { active: true, category, productCount: originalProductCount };

      // Attempt a second scrape for the same category
      const res = await fetch(`http://localhost:${server.port}/api/scrape/${category}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });

      // Should be rejected with 409
      expect(res.status).toBe(409);

      const body = (await res.json()) as { error: string };
      expect(body.error).toBe(`Scrape already in progress for ${category}`);

      // Original scrape state should be unaffected
      expect(scrapeStates[category]!.active).toBe(true);
      expect(scrapeStates[category]!.productCount).toBe(originalProductCount);

      // Clean up for next iteration
      delete scrapeStates[category];
    }
  });
});

// --- Unit tests for API endpoints ---
// **Validates: Requirements 3.1, 3.2, 3.3, 3.4, 3.5, 3.6, 10.4**

describe("API endpoint unit tests", () => {
  test("GET /api/products/firearms returns correct response shape", async () => {
    const res = await fetch(`http://localhost:${server.port}/api/products/firearms`);
    expect(res.status).toBe(200);
    const body = (await res.json()) as Record<string, unknown>;
    expect(Array.isArray(body.data)).toBe(true);
    expect(typeof body.total).toBe("number");
    expect(typeof body.page).toBe("number");
    expect(typeof body.pageSize).toBe("number");
    expect(typeof body.totalPages).toBe("number");
    expect(body.scrapedAt === null || typeof body.scrapedAt === "string").toBe(true);
  });

  test("CORS headers are present on responses", async () => {
    const res = await fetch(`http://localhost:${server.port}/api/products/firearms`);
    expect(res.headers.get("Access-Control-Allow-Origin")).toBe("*");
    const methods = res.headers.get("Access-Control-Allow-Methods") ?? "";
    expect(methods).toContain("GET");
    expect(methods).toContain("POST");
  });

  test("OPTIONS request returns 204 with CORS headers", async () => {
    const res = await fetch(`http://localhost:${server.port}/api/products/firearms`, {
      method: "OPTIONS",
    });
    expect(res.status).toBe(204);
    expect(res.headers.get("Access-Control-Allow-Origin")).toBe("*");
    const methods = res.headers.get("Access-Control-Allow-Methods") ?? "";
    expect(methods).toContain("GET");
    expect(methods).toContain("POST");
  });

  test("Invalid category returns 400", async () => {
    const res = await fetch(`http://localhost:${server.port}/api/products/invalid`);
    expect(res.status).toBe(400);
    const body = (await res.json()) as { error: string };
    expect(body.error).toContain("Invalid category");
  });

  test("POST /api/scrape/firearms returns 200 with message", async () => {
    const originalFetch = globalThis.fetch;
    globalThis.fetch = (async () =>
      new Response("<html></html>", { status: 200 })) as typeof fetch;

    try {
      const res = await originalFetch(
        `http://localhost:${server.port}/api/scrape/firearms`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({}),
        }
      );
      expect(res.status).toBe(200);
      const body = (await res.json()) as { message: string };
      expect(typeof body.message).toBe("string");

      // Wait for the async scrape to finish with mocked fetch
      await new Promise((r) => setTimeout(r, 200));
    } finally {
      globalThis.fetch = originalFetch;
      // Clean up scrape state
      delete scrapeStates["firearms"];
    }
  });

  test("GET /api/scrape/firearms/status returns correct shape", async () => {
    const res = await fetch(
      `http://localhost:${server.port}/api/scrape/firearms/status`
    );
    expect(res.status).toBe(200);
    const body = (await res.json()) as Record<string, unknown>;
    expect(typeof body.active).toBe("boolean");
    expect(typeof body.productCount).toBe("number");
  });

  test("GET /api/brands/firearms returns an array", async () => {
    const res = await fetch(
      `http://localhost:${server.port}/api/brands/firearms`
    );
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(Array.isArray(body)).toBe(true);
  });

  test("Unknown route returns 404", async () => {
    const res = await fetch(`http://localhost:${server.port}/api/unknown`);
    expect(res.status).toBe(404);
  });
});
