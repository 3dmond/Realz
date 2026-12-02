import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { fetchProducts, fetchTrendingStickerIds } from "@/lib/queries";
import ProductCard from "@/components/ui-bits/ProductCard";

export default function TrendingPage() {
  const { data: dbProducts = [] } = useQuery({
    queryKey: ["products"],
    queryFn: fetchProducts,
  });

  const { data: trendingIds = [] } = useQuery({
    queryKey: ["trending-sticker-ids"],
    queryFn: fetchTrendingStickerIds,
  });

  const trendingProducts = useMemo(() => {
    if (!dbProducts || dbProducts.length === 0) return [];
    if (trendingIds && trendingIds.length > 0) {
      const idMap = new Map(dbProducts.map((p) => [p.id, p]));
      const matched = trendingIds
        .map((id) => idMap.get(id))
        .filter((p): p is (typeof dbProducts)[0] => !!p);
      if (matched.length > 0) return matched;
    }
    const featured = dbProducts.filter((p) => p.is_featured);
    if (featured.length > 0) return featured;
    return dbProducts;
  }, [dbProducts, trendingIds]);

  return (
    <div className="relative w-full flex flex-col min-h-screen bg-background overflow-hidden">
      {/* Background Lighting */}
      <div
        className="fixed inset-0 pointer-events-none -z-50"
        style={{
          background: `
            radial-gradient(ellipse 90% 60% at 20% 12%, rgba(109, 40, 217, 0.15) 0%, rgba(67, 24, 140, 0.04) 55%, transparent 100%),
            radial-gradient(ellipse 80% 65% at 85% 35%, rgba(45, 60, 160, 0.13) 0%, rgba(25, 25, 80, 0.03) 60%, transparent 100%),
            radial-gradient(ellipse 65% 50% at 50% 50%, rgba(91, 33, 182, 0.07) 0%, transparent 100%)
          `,
        }}
      />
      <div className="fixed inset-0 bg-noise pointer-events-none -z-40" />

      <main className="relative z-10 w-full max-w-[1600px] mx-auto px-4 sm:px-8 py-6 sm:py-10">
        {/* Header */}
        <div className="relative flex items-center justify-between mb-8 sm:mb-10">
          <Link
            to="/"
            className="p-2.5 rounded-full bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.1] text-foreground transition-all cursor-pointer shrink-0 z-10"
            aria-label="Back to home"
          >
            <ArrowLeft className="h-5 w-5" />
          </Link>
          <h1 className="absolute left-1/2 -translate-x-1/2 text-3xl sm:text-4xl md:text-5xl font-bold text-foreground text-center font-['Caveat',cursive] tracking-wide select-none">
            <span>Trending Drops</span>
          </h1>
          <div className="w-10 shrink-0" aria-hidden="true" />
        </div>

        {/* Sticker Wall View */}
        <div className="relative z-10 grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 xl:grid-cols-8 gap-3 sm:gap-5 md:gap-6 items-center pt-2 sm:pt-4">
          {trendingProducts.map((product, idx) => (
            <div key={product.id} className="transition-all duration-300">
              <ProductCard product={product} index={idx} />
            </div>
          ))}
        </div>
      </main>
    </div>
  );
}
