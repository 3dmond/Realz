import { Plus, Check } from "lucide-react";
import { Link } from "react-router-dom";
import { useCart } from "@/store/cart";
import type { Product } from "@/lib/queries";

export default function ProductCard({
  product,
}: {
  product: Product;
  index?: number;
  spatialProfile?: unknown;
}) {
  const add = useCart((s) => s.add);
  const remove = useCart((s) => s.remove);
  const isInCart = useCart((s) => Boolean(s.items[product.id]));

  const src = product.image_url || null;
  const isValidImage = typeof src === "string" && src.trim().length > 0;
  const computedImageSrc = isValidImage ? src : null;

  return (
    <div className="relative group flex items-center justify-center aspect-square w-full select-none">
      {/* Artwork Link: Perfectly clear ALWAYS — crisp rendering, zero blurring/transform, no hover discrepancy */}
      <Link
        to={`/product/${product.id}`}
        className="relative flex items-center justify-center w-full h-full p-2 z-10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/80 focus-visible:ring-offset-2 focus-visible:ring-offset-background rounded-xl"
      >
        {computedImageSrc ? (
          <img
            src={
              computedImageSrc.includes("unsplash.com")
                ? computedImageSrc +
                  (computedImageSrc.includes("?") ? "&" : "?") +
                  "w=400&q=75&auto=format&fit=crop"
                : computedImageSrc
            }
            alt={product.title}
            loading="lazy"
            decoding="async"
            style={{
              imageRendering: "-webkit-optimize-contrast",
            }}
            className="h-full w-full object-contain drop-shadow-[0_4px_12px_rgba(0,0,0,0.65)]"
          />
        ) : (
          <div className="h-full w-full bg-white/[0.04] border border-white/[0.06] animate-pulse flex flex-col items-center justify-center rounded-lg">
            <div className="w-8 h-8 rounded-full border-2 border-primary/20 border-t-primary animate-spin mb-2" />
            <span className="text-[10px] font-black uppercase tracking-widest text-muted-foreground/40">
              No Asset
            </span>
          </div>
        )}
      </Link>

      {/* Floating Action Button */}
      <button
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          if (isInCart) {
            remove(product.id);
          } else {
            add({ id: product.id, title: product.title, image_url: src || "", price: product.price }, 1);
          }
        }}
        aria-label={
          isInCart
            ? `Remove ${product.title} from selections`
            : `Add ${product.title} to selections`
        }
        className={`absolute bottom-1 right-1 z-20 w-6 h-6 sm:w-7 sm:h-7 rounded-full flex items-center justify-center transition-all duration-200 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1 focus-visible:ring-offset-background active:scale-90 ${
          isInCart
            ? "bg-white text-black border border-white shadow-[0_0_12px_rgba(255,255,255,0.45)] hover:scale-110"
            : "bg-black/60 backdrop-blur-md border border-white/20 text-white/80 shadow-md group-hover:bg-primary group-hover:text-white group-hover:border-primary/60 hover:!bg-white hover:!text-black hover:!border-white hover:scale-110"
        }`}
      >
        {isInCart ? (
          <Check className="h-3 w-3 sm:h-3.5 sm:w-3.5 stroke-[2.5]" />
        ) : (
          <Plus className="h-3 w-3 sm:h-3.5 sm:w-3.5 stroke-[2.5]" />
        )}
      </button>
    </div>
  );
}
