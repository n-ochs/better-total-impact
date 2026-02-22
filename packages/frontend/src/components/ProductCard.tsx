import type { DbProduct } from "@/lib/api";

interface ProductCardProps {
  product: DbProduct;
}

export function ProductCard({ product }: ProductCardProps) {
  const showRrp = product.rrpPrice && product.rrpPrice !== product.price;

  return (
    <a
      href={product.url}
      target="_blank"
      rel="noopener noreferrer"
      className="block border rounded-lg shadow-sm hover:shadow-md transition-shadow overflow-hidden bg-card"
    >
      <div className="aspect-square bg-muted flex items-center justify-center overflow-hidden">
        <img
          src={product.imageUrl}
          alt={product.name}
          className="object-contain w-full h-full p-2"
          loading="lazy"
        />
      </div>
      <div className="p-3 space-y-1">
        <p className="text-xs text-muted-foreground">{product.brand}</p>
        <p className="text-sm font-medium line-clamp-2 leading-tight">
          {product.name}
        </p>
        <div className="flex items-center gap-2">
          <span className="text-sm font-bold">{product.price}</span>
          {showRrp && (
            <span className="text-xs text-muted-foreground line-through">
              {product.rrpPrice}
            </span>
          )}
        </div>
      </div>
    </a>
  );
}
