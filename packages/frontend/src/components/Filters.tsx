import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

interface FiltersProps {
  brands: string[];
  selectedBrand: string;
  onBrandChange: (brand: string) => void;
  minPrice: string;
  maxPrice: string;
  onMinPriceChange: (v: string) => void;
  onMaxPriceChange: (v: string) => void;
  disabled?: boolean;
}

export function Filters({
  brands,
  selectedBrand,
  onBrandChange,
  minPrice,
  maxPrice,
  onMinPriceChange,
  onMaxPriceChange,
  disabled,
}: FiltersProps) {
  return (
    <div className="flex items-center gap-3">
      <Select
        value={selectedBrand}
        onValueChange={onBrandChange}
        disabled={disabled}
      >
        <SelectTrigger className="w-[180px]">
          <SelectValue placeholder="All Brands" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="__all__">All Brands</SelectItem>
          {brands.map((brand) => (
            <SelectItem key={brand} value={brand}>
              {brand}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      <Input
        type="number"
        placeholder="Min price"
        value={minPrice}
        onChange={(e) => onMinPriceChange(e.target.value)}
        disabled={disabled}
        className="w-28"
      />
      <Input
        type="number"
        placeholder="Max price"
        value={maxPrice}
        onChange={(e) => onMaxPriceChange(e.target.value)}
        disabled={disabled}
        className="w-28"
      />
    </div>
  );
}
