import { useQuery } from "@tanstack/react-query";
import { useParams, useNavigate } from "react-router-dom";
import { Plus, Check, X, ArrowLeft } from "lucide-react";
import { fetchProduct } from "@/lib/queries";
import { useCart } from "@/store/cart";
import { toast } from "sonner";

export default function Product() {
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();
  const productId = Number(id);

  const { data: product, isLoading } = useQuery({
    queryKey: ["product", productId],
    queryFn: () => fetchProduct(productId),
    enabled: !isNaN(productId),
  });

  const add = useCart((s) => s.add);
  const remove = useCart((s) => s.remove);
  const itemsMap = useCart((s) => s.items);

  if (isLoading || !product) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-24 text-center text-muted-foreground flex flex-col items-center justify-center">
        <div className="w-8 h-8 rounded-full border-2 border-primary/20 border-t-primary animate-spin mb-4" />
        <p className="text-sm font-bold uppercase tracking-widest">Loading sticker…</p>
      </div>
    );
  }

  const currentImageSrc = product.image_url || null;
  const isValidImage = typeof currentImageSrc === "string" && currentImageSrc.trim().length > 0;
  const displayImageSrc = isValidImage ? currentImageSrc : null;

  const isInCart = Boolean(itemsMap[product.id]);

  const handleClose = () => {
    if (window.history.length > 1) {
      navigate(-1);
    } else if (product.category_id) {
      navigate(`/?category=${product.category_id}`);
    } else {
      navigate("/");
    }
  };

  const handleToggleCart = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (isInCart) {
      remove(product.id);
      toast.info(`Removed from selections`);
    } else {
      add(
        {
          id: product.id,
          title: product.title,
          image_url: product.image_url || "",
          price: product.price,
        },
        1,
      );
      toast.success(`Added to selections`);
    }
  };

  return (
    <div className="mx-auto w-full max-w-[1200px] px-4 sm:px-8 py-6 sm:py-10">
      {/* Top Header Bar: Close 'X' button */}
      <div className="flex items-center justify-end mb-8">
        {/* X Close Button */}
        <button
          onClick={handleClose}
          aria-label="Close view"
          title="Close view"
          className="w-10 h-10 rounded-full bg-white/[0.06] hover:bg-white/[0.14] border border-white/[0.12] flex items-center justify-center text-white/80 hover:text-white cursor-pointer transition-all hover:scale-105 active:scale-95 shadow-md"
        >
          <X className="w-5 h-5 stroke-[2.5]" />
        </button>
      </div>

      {/* Main Container: Centered, clean layout — Image FIRST, Name below image */}
      <div className="flex flex-col items-center justify-center max-w-2xl mx-auto">
        {/* 1. IMAGE FIRST */}
        <div className="relative w-full aspect-square max-w-[480px] p-6 sm:p-10 flex items-center justify-center rounded-3xl bg-white/[0.02] border border-white/[0.08] backdrop-blur-md shadow-2xl overflow-visible select-none group">
          {displayImageSrc ? (
            <img
              src={displayImageSrc}
              alt={product.title}
              fetchPriority="high"
              decoding="async"
              className="max-h-full max-w-full object-contain filter drop-shadow-[0_20px_35px_rgba(0,0,0,0.9)] transition-transform duration-300 group-hover:scale-105"
            />
          ) : (
            <div className="h-full w-full bg-muted/20 animate-pulse rounded-2xl" />
          )}

          {/* Direct floating add/check button on corner */}
          <button
            onClick={handleToggleCart}
            aria-label={
              isInCart
                ? `Remove from selections`
                : `Add to selections`
            }
            className={`absolute bottom-4 right-4 z-20 min-w-[48px] min-h-[48px] w-12 h-12 rounded-full flex items-center justify-center transition-all duration-200 cursor-pointer shadow-xl active:scale-90 ${
              isInCart
                ? "bg-white text-black border border-white shadow-[0_0_20px_rgba(255,255,255,0.5)] hover:scale-110"
                : "bg-black/70 backdrop-blur-md border border-white/25 text-white hover:bg-primary hover:text-white hover:border-primary/60 hover:shadow-[0_0_20px_rgba(139,92,246,0.6)] hover:scale-110"
            }`}
          >
            {isInCart ? (
              <Check className="h-6 w-6 stroke-[2.5]" />
            ) : (
              <Plus className="h-6 w-6 stroke-[2.5]" />
            )}
          </button>
        </div>

        {/* 2. NAME BELOW IMAGE */}
        <div className="mt-8 text-center flex flex-col items-center max-w-xl">
          <h1 className="text-2xl sm:text-3xl md:text-4xl font-extrabold text-foreground tracking-tight capitalize">
            {product.title}
          </h1>

          {product.description && (
            <p className="mt-3 text-sm text-muted-foreground leading-relaxed">
              {product.description}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
