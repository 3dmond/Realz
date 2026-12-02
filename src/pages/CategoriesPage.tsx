import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { useNavigate, Link } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { fetchCategories, fetchProducts } from "@/lib/queries";
import CategoryCard from "@/components/ui-bits/CategoryCard";

export default function CategoriesPage() {
  const navigate = useNavigate();

  const { data: cats = [] } = useQuery({
    queryKey: ["categories"],
    queryFn: fetchCategories,
  });

  const { data: dbProducts = [] } = useQuery({
    queryKey: ["products"],
    queryFn: fetchProducts,
  });

  const availableCategories = useMemo(() => {
    return cats.filter((c) => c.is_active !== false && c.name.toLowerCase() !== "uncategorized");
  }, [cats]);

  const getCategoryThumbnail = (categoryId: number | string) => {
    const firstProduct = dbProducts.find((p) => p.category_id === categoryId && p.image_url);
    return firstProduct?.image_url || null;
  };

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
        {/* Top Header */}
        <div className="relative flex items-center justify-between mb-8 sm:mb-10">
          <Link
            to="/"
            className="p-2.5 rounded-full bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.1] text-foreground transition-all cursor-pointer shrink-0 z-10"
            aria-label="Back to home"
          >
            <ArrowLeft className="h-5 w-5" />
          </Link>
          <h1 className="absolute left-1/2 -translate-x-1/2 text-3xl sm:text-4xl md:text-5xl font-bold text-foreground text-center font-['Caveat',cursive] tracking-wide select-none">
            <span>Categories</span>
          </h1>
          <div className="w-10 shrink-0" aria-hidden="true" />
        </div>

        {/* Categories Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4 sm:gap-6 text-left">
          {availableCategories.map((cat, idx) => (
            <div key={cat.id} className="transition-all duration-300">
              <CategoryCard
                index={idx}
                title={cat.name}
                image={getCategoryThumbnail(cat.id)}
                onClick={() => navigate(`/?category=${cat.id}`)}
              />
            </div>
          ))}
        </div>
      </main>
    </div>
  );
}
