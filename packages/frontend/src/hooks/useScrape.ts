import { useState, useEffect, useCallback, useRef } from "react";
import { triggerScrape, fetchScrapeStatus, type Category } from "@/lib/api";

export function useScrape(category: Category, onComplete: () => void) {
  const [scraping, setScraping] = useState(false);
  const [productCount, setProductCount] = useState(0);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const startScrape = useCallback(async (maxPage?: number) => {
    setScraping(true);
    setProductCount(0);
    try {
      await triggerScrape(category, maxPage);
    } catch {
      setScraping(false);
      return;
    }

    // Start polling
    intervalRef.current = setInterval(async () => {
      try {
        const status = await fetchScrapeStatus(category);
        setProductCount(status.productCount);
        if (!status.active) {
          clearInterval(intervalRef.current!);
          intervalRef.current = null;
          setScraping(false);
          onComplete();
        }
      } catch {
        // ignore polling errors
      }
    }, 2000);
  }, [category, onComplete]);

  // Cleanup on unmount or category change
  useEffect(() => {
    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
      }
    };
  }, [category]);

  return { scraping, productCount, startScrape };
}
