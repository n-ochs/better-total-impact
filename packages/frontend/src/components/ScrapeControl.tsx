import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

interface ScrapeControlProps {
  onScrape: (maxPage?: number) => void;
  scraping: boolean;
  productCount: number;
  disabled?: boolean;
}

export function ScrapeControl({
  onScrape,
  scraping,
  productCount,
  disabled,
}: ScrapeControlProps) {
  const [maxPage, setMaxPage] = useState("");

  const handleScrape = () => {
    const parsed = maxPage ? parseInt(maxPage, 10) : undefined;
    onScrape(parsed && parsed > 0 ? parsed : undefined);
  };

  return (
    <div className="flex items-center gap-3">
      <Input
        type="number"
        placeholder="Max pages"
        value={maxPage}
        onChange={(e) => setMaxPage(e.target.value)}
        disabled={scraping || disabled}
        className="w-28"
        min={1}
      />
      <Button
        onClick={handleScrape}
        disabled={scraping || disabled}
      >
        Refetch
      </Button>

      {scraping && (
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <span className="inline-block h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
          <span>Fetched {productCount} products so far...</span>
        </div>
      )}
    </div>
  );
}
