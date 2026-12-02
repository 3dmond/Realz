import { useState, useMemo, useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useSearchParams, Link } from "react-router-dom";
import {
  fetchCategories,
  fetchProducts,
  fetchTrendingStickerIds,
  fetchStickerPacks,
} from "@/lib/queries";
import { formatCategoryTitle, cn } from "@/lib/utils";
import { ChevronRight } from "lucide-react";
import ProductCard from "@/components/ui-bits/ProductCard";
import CategoryCard from "@/components/ui-bits/CategoryCard";

export default function Home() {
  const queryClient = useQueryClient();

  const { data: cats = [] } = useQuery({
    queryKey: ["categories"],
    queryFn: fetchCategories,
  });
  const { data: dbProducts = [] } = useQuery({
    queryKey: ["products"],
    queryFn: fetchProducts,
  });
  const { data: trendingIds = [] } = useQuery({
    queryKey: ["trending-sticker-ids"],
    queryFn: fetchTrendingStickerIds,
  });
  const { data: allPacks = [] } = useQuery({
    queryKey: ["sticker-packs"],
    queryFn: fetchStickerPacks,
  });

  // Listen for admin live updates to trending drops and showcase
  useEffect(() => {
    const handleTrendingUpdate = () => {
      queryClient.invalidateQueries({ queryKey: ["trending-sticker-ids"] });
      queryClient.invalidateQueries({ queryKey: ["sticker-packs"] });
    };

    window.addEventListener("realz_trending_updated", handleTrendingUpdate);
    window.addEventListener("realz_packs_updated", handleTrendingUpdate);
    return () => {
      window.removeEventListener("realz_trending_updated", handleTrendingUpdate);
      window.removeEventListener("realz_packs_updated", handleTrendingUpdate);
    };
  }, [queryClient]);

  const [searchParams, setSearchParams] = useSearchParams();
  const [selectedCategory, setSelectedCategory] = useState<string | number>("ALL");
  const [selectedPackId, setSelectedPackId] = useState<string | null>(null);

  // Sync state with URL params
  useEffect(() => {
    const catParam = searchParams.get("category");
    if (catParam) {
      setSelectedCategory(isNaN(Number(catParam)) ? catParam : Number(catParam));
    } else {
      setSelectedCategory("ALL");
    }

    const packParam = searchParams.get("pack");
    if (packParam) {
      setSelectedPackId(packParam);
    } else {
      setSelectedPackId(null);
    }
  }, [searchParams]);

  useEffect(() => {
    const handleReset = () => {
      setSearchParams({});
      setSelectedCategory("ALL");
      setSelectedPackId(null);
      window.scrollTo({ top: 0, behavior: "smooth" });
    };
    window.addEventListener("reset-home", handleReset);
    return () => window.removeEventListener("reset-home", handleReset);
  }, [setSearchParams]);

  const availableCategories = useMemo(() => {
    return cats.filter((c) => c.is_active !== false && c.name.toLowerCase() !== "uncategorized");
  }, [cats]);

  const categoryProducts = useMemo(() => {
    if (selectedCategory === "ALL") return dbProducts;
    const cat = cats.find((c) => c.id === selectedCategory || c.slug === selectedCategory);
    const catId = cat ? cat.id : Number(selectedCategory);
    return dbProducts.filter((p) => p.category_id === catId);
  }, [dbProducts, selectedCategory, cats]);

  const categoryProductIds = useMemo(() => {
    return new Set(categoryProducts.map((p) => p.id));
  }, [categoryProducts]);

  const categoryPacks = useMemo(() => {
    if (selectedCategory === "ALL" || !allPacks) return [];
    return allPacks.filter((pack) => {
      if (pack.id === "pack_trending_picks" || pack.id === "pack_put_them_everywhere") return false;
      return pack.sticker_ids && pack.sticker_ids.some((id) => categoryProductIds.has(Number(id)));
    });
  }, [allPacks, selectedCategory, categoryProductIds]);

  const visiblePacks = useMemo(() => {
    if (selectedCategory === "ALL") return dbProducts;
    if (selectedPackId) {
      const activePack = allPacks.find((p) => p.id === selectedPackId);
      if (activePack && activePack.sticker_ids) {
        const idSet = new Set(activePack.sticker_ids.map(Number));
        return categoryProducts.filter((p) => idSet.has(p.id));
      }
    }
    return categoryProducts;
  }, [categoryProducts, selectedPackId, allPacks, selectedCategory, dbProducts]);

  // Main page Trending Drops: EXACTLY 2 rows (16 items max)
  const trendingTwoRows = useMemo(() => {
    if (!dbProducts || dbProducts.length === 0) return [];
    if (trendingIds && trendingIds.length > 0) {
      const idMap = new Map(dbProducts.map((p) => [p.id, p]));
      const matched = trendingIds
        .map((id) => idMap.get(id))
        .filter((p): p is (typeof dbProducts)[0] => !!p);
      if (matched.length > 0) return matched.slice(0, 16);
    }
    const featured = dbProducts.filter((p) => p.is_featured);
    if (featured.length > 0) return featured.slice(0, 16);
    return dbProducts.slice(0, 16);
  }, [dbProducts, trendingIds]);

  const handleCategoryClick = (catId: number | string) => {
    if (catId === "ALL") {
      setSearchParams({});
      setSelectedCategory("ALL");
    } else {
      setSearchParams({ category: String(catId) });
      setSelectedCategory(catId);
    }
    setSelectedPackId(null);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handlePackClick = (packId: string | null) => {
    const nextParams = new URLSearchParams(searchParams);
    if (packId) {
      nextParams.set("pack", packId);
    } else {
      nextParams.delete("pack");
    }
    setSelectedPackId(packId);
    setSearchParams(nextParams);
  };

  const getCategoryName = (idOrName: string | number) => {
    if (idOrName === "ALL") return "All Stickers";
    const cat = cats.find((c) => c.id === idOrName);
    return cat ? formatCategoryTitle(cat.name) : "Category";
  };

  const getCategoryThumbnail = (categoryId: number | string) => {
    const firstProduct = dbProducts.find((p) => p.category_id === categoryId && p.image_url);
    return firstProduct?.image_url || null;
  };

  const currentCategoryCount = useMemo(() => {
    return categoryProducts.length;
  }, [categoryProducts]);

  return (
    <div className="relative w-full flex flex-col min-h-screen bg-background overflow-hidden">
      {/* 1. Diffuse Multi-Point Atmospheric Color Wash */}
      <div
        className="fixed inset-0 pointer-events-none -z-50"
        style={{
          background: `
            radial-gradient(ellipse 90% 60% at 20% 12%, rgba(109, 40, 217, 0.15) 0%, rgba(67, 24, 140, 0.04) 55%, transparent 100%),
            radial-gradient(ellipse 80% 65% at 85% 35%, rgba(45, 60, 160, 0.13) 0%, rgba(25, 25, 80, 0.03) 60%, transparent 100%),
            radial-gradient(ellipse 85% 60% at 15% 82%, rgba(134, 25, 143, 0.09) 0%, rgba(74, 4, 78, 0.02) 55%, transparent 100%),
            radial-gradient(ellipse 65% 50% at 50% 50%, rgba(91, 33, 182, 0.07) 0%, transparent 100%)
          `,
        }}
      />

      {/* 2. Soft Edge Vignette for Spatial Atmosphere */}
      <div
        className="fixed inset-0 pointer-events-none -z-45"
        style={{
          background:
            "radial-gradient(ellipse 95% 85% at 50% 50%, transparent 52%, rgba(5, 4, 13, 0.6) 100%)",
        }}
      />

      {/* 3. Tactile Vinyl Micro-grain Overlay */}
      <div className="fixed inset-0 bg-noise pointer-events-none -z-40" />

      {/* Main Storefront */}
      <main className="relative z-10 w-full pt-2 sm:pt-4 pb-16">
        {selectedCategory === "ALL" ? (
          <>
            {/* 1. Categories Section — Maintained theme, single non-broken horizontal row, properly spaced & responsive */}
            <section className="relative mx-auto w-full max-w-[1600px] px-4 pt-2 pb-8 sm:px-8">
              {/* Localized subtle backlighting */}
              <div
                className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-full max-w-[1200px] h-64 pointer-events-none -z-10 blur-3xl opacity-50"
                style={{
                  background:
                    "radial-gradient(ellipse at center, rgba(139, 92, 246, 0.08) 0%, transparent 70%)",
                }}
              />

              <div className="relative z-10 flex items-center justify-between mb-5 sm:mb-6">
                <h2 className="text-3xl sm:text-4xl md:text-5xl font-bold text-foreground flex items-center font-['Caveat',cursive] tracking-wide select-none">
                  <span className="border-b border-white/[0.18] pb-1">Categories</span>
                </h2>

                {/* Clickable link navigating to dedicated Categories page */}
                <Link
                  to="/categories"
                  className="group flex items-center gap-1 text-xs sm:text-sm font-bold text-primary hover:text-primary/80 transition-colors uppercase tracking-wider cursor-pointer select-none"
                >
                  <span>All categories</span>
                  <ChevronRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                </Link>
              </div>

              {/* Single horizontal line of categories across all screens, scrollable horizontally */}
              <div className="w-full overflow-x-auto no-scrollbar pb-2">
                <div className="flex flex-nowrap items-stretch gap-3 sm:gap-6 md:gap-8 w-max mx-auto px-1 text-left">
                  {availableCategories.map((cat, idx) => (
                    <div
                      key={cat.id}
                      className="shrink-0 w-[135px] sm:w-[180px] md:w-[210px] lg:w-[230px] transition-all duration-300"
                    >
                      <CategoryCard
                        index={idx}
                        title={cat.name}
                        image={getCategoryThumbnail(cat.id)}
                        onClick={() => handleCategoryClick(cat.id)}
                      />
                    </div>
                  ))}
                </div>
              </div>
            </section>

            {/* 2. Trending Drops Section — Strictly 2 rows only on main page, with link to dedicated page */}
            {trendingTwoRows.length > 0 && (
              <section
                id="trending-section"
                className="relative mx-auto w-full max-w-[1600px] px-4 pt-2 pb-12 sm:px-8"
              >
                {/* Localized subtle illumination behind trending stickers */}
                <div
                  className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-full max-w-[1400px] h-96 pointer-events-none -z-10 blur-3xl opacity-45"
                  style={{
                    background:
                      "radial-gradient(ellipse at center, rgba(124, 58, 237, 0.08) 0%, transparent 70%)",
                  }}
                />

                <div className="relative z-10 flex items-center justify-between mb-8 sm:mb-12">
                  <h2 className="text-3xl sm:text-4xl md:text-5xl font-bold text-foreground flex items-center font-['Caveat',cursive] tracking-wide select-none">
                    <span className="border-b border-white/[0.18] pb-1">Trending Drops</span>
                  </h2>

                  {/* Clickable link navigating to dedicated Trending Drops page */}
                  <Link
                    to="/trending"
                    className="group flex items-center gap-1 text-xs sm:text-sm font-bold text-primary hover:text-primary/80 transition-colors uppercase tracking-wider cursor-pointer select-none"
                  >
                    <span>all drops</span>
                    <ChevronRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                  </Link>
                </div>

                {/* Sticker Wall View: Exactly 2 rows across all viewport widths */}
                <div className="relative z-10 grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 xl:grid-cols-8 gap-3 sm:gap-5 md:gap-6 items-center pt-2 sm:pt-4">
                  {trendingTwoRows.map((pack, idx) => (
                    <div
                      key={pack.id}
                      className={cn(
                        "transition-all duration-300",
                        // Strictly 2 rows:
                        // mobile (<sm, 3 cols): items 0-5 (first 6) visible, 6+ hidden
                        // sm (4 cols): items 0-7 (first 8) visible, 8+ hidden
                        // md (5 cols): items 0-9 (first 10) visible, 10+ hidden
                        // lg (6 cols): items 0-11 (first 12) visible, 12+ hidden
                        // xl (8 cols): all 16 items visible
                        idx >= 6 && "hidden sm:block",
                        idx >= 8 && "sm:hidden md:block",
                        idx >= 10 && "md:hidden lg:block",
                        idx >= 12 && "lg:hidden xl:block"
                      )}
                    >
                      <ProductCard product={pack} index={idx} />
                    </div>
                  ))}
                </div>
              </section>
            )}
          </>
        ) : (
          /* Category Sticker Wall View: Full-width sticker wall, no filtering, no details exposed */
          <section className="mx-auto w-full max-w-[1600px] px-4 pb-12 sm:px-8">
            {/* Category Header with Clean Title & Back Button */}
            <div className="flex items-center justify-between mb-8 sm:mb-10">
              <h2 className="text-3xl sm:text-4xl md:text-5xl font-bold text-foreground flex items-center font-['Caveat',cursive] tracking-wide select-none">
                <span className="border-b border-white/[0.18] pb-1">{getCategoryName(selectedCategory)}</span>
              </h2>
              <button
                onClick={() => handleCategoryClick("ALL")}
                className="text-xs font-bold text-muted-foreground hover:text-foreground transition-colors uppercase tracking-widest cursor-pointer px-3.5 py-1.5 rounded-lg border border-white/[0.08] hover:border-white/20 bg-white/[0.02]"
              >
                ← Back to Categories
              </button>
            </div>

            {/* Optional Category Packs Selector (if packs configured in admin for this category) */}
            {categoryPacks.length > 0 && (
              <div className="flex items-center gap-2 overflow-x-auto pb-4 mb-6 no-scrollbar scrollbar-none">
                <button
                  onClick={() => handlePackClick(null)}
                  className={cn(
                    "px-4 py-2 rounded-full text-xs font-bold uppercase tracking-wider transition-all duration-200 cursor-pointer select-none shrink-0",
                    selectedPackId === null
                      ? "bg-primary text-primary-foreground shadow-[0_0_14px_var(--color-primary-glow)] font-black"
                      : "bg-white/[0.04] text-muted-foreground hover:bg-white/[0.08] hover:text-foreground border border-white/[0.08]"
                  )}
                >
                  All {getCategoryName(selectedCategory)} ({currentCategoryCount})
                </button>
                {categoryPacks.map((pack) => (
                  <button
                    key={pack.id}
                    onClick={() => handlePackClick(pack.id)}
                    className={cn(
                      "px-4 py-2 rounded-full text-xs font-bold uppercase tracking-wider transition-all duration-200 cursor-pointer select-none shrink-0",
                      selectedPackId === pack.id
                        ? "bg-primary text-primary-foreground shadow-[0_0_14px_var(--color-primary-glow)] font-black"
                        : "bg-white/[0.04] text-muted-foreground hover:bg-white/[0.08] hover:text-foreground border border-white/[0.08]"
                    )}
                  >
                    {pack.title}
                  </button>
                ))}
              </div>
            )}

            {/* Full-width Tactile Sticker Wall: Pure floating objects without name tags or chrome */}
            {visiblePacks.length === 0 ? (
              <div className="text-center py-16 border border-white/[0.06] rounded-2xl bg-white/[0.01]">
                <p className="text-muted-foreground text-sm font-medium">
                  No stickers found in this selection.
                </p>
              </div>
            ) : (
              <div className="relative z-10 grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 xl:grid-cols-8 gap-3 sm:gap-5 md:gap-6 items-center pt-2 sm:pt-4">
                {visiblePacks.map((pack, idx) => (
                  <div key={pack.id} className="transition-all duration-300">
                    <ProductCard product={pack} index={idx} />
                  </div>
                ))}
              </div>
            )}
          </section>
        )}
      </main>
    </div>
  );
}
