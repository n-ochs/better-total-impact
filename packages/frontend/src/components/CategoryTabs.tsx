import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { Category } from "@/lib/api";

interface CategoryTabsProps {
  category: Category;
  onCategoryChange: (category: Category) => void;
  disabled?: boolean;
}

const CATEGORIES: { value: Category; label: string }[] = [
  { value: "firearms", label: "Firearms" },
  { value: "accessories", label: "Accessories" },
  { value: "ammo", label: "Ammo" },
];

export function CategoryTabs({ category, onCategoryChange, disabled }: CategoryTabsProps) {
  return (
    <Tabs value={category} onValueChange={(v) => onCategoryChange(v as Category)}>
      <TabsList>
        {CATEGORIES.map((c) => (
          <TabsTrigger key={c.value} value={c.value} disabled={disabled}>
            {c.label}
          </TabsTrigger>
        ))}
      </TabsList>
    </Tabs>
  );
}
