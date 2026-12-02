import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";
import {
  applyCategoriesOverlay,
  applyPacksOverlay,
  applyStorefrontProductsOverlay,
  applySubcategoriesOverlay,
  getDraftOverlayForPreview,
} from "@/lib/admin-staging";

export type Category = {
  id: number;
  name: string;
  slug: string;
  is_active?: boolean;
  created_at?: string;
  updated_at?: string;
};

export type Subcategory = {
  id: number;
  category_id: number;
  name: string;
  slug: string;
};

export type Product = {
  id: number;
  title: string;
  description?: string | null;
  image_url: string;
  image_storage_key?: string | null;
  category_id: number;
  subcategory_id?: number | null;
  keywords?: string[] | null;
  is_featured?: boolean | null;
  is_active?: boolean;
  status?: "draft" | "published" | "archived";
  price?: number;
  stock_quantity?: number;
  created_at?: string;
  updated_at?: string;
};

export const DEFAULT_SUBCATEGORIES: Subcategory[] = [
  { id: 1, category_id: 49134, name: "Rick and Morty", slug: "rick-and-morty" },
  { id: 2, category_id: 49134, name: "The Simpsons", slug: "the-simpsons" },
  { id: 3, category_id: 49134, name: "The Boondocks", slug: "the-boondocks" },
  { id: 4, category_id: 49134, name: "Arcane", slug: "arcane" },
  { id: 5, category_id: 49134, name: "Family Guy", slug: "family-guy" },
  { id: 6, category_id: 49134, name: "South Park", slug: "south-park" },
  { id: 7, category_id: 49134, name: "American Dad!", slug: "american-dad" },
];

type DbCategory = Database["public"]["Tables"]["categories"]["Row"] & {
  slug?: string;
};

export async function fetchCategories(): Promise<Category[]> {
  const { data, error } = await supabase
    .from("categories")
    .select("*")
    .order("name", { ascending: true });

  if (error) throw error;
  const list = ((data as DbCategory[]) || [])
    .filter((c) => c.is_active !== false)
    .map((c) => ({
      ...c,
      slug:
        c.slug ||
        c.name
          .trim()
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/^-|-$/g, ""),
    }));

  const overlay = getDraftOverlayForPreview();
  if (!overlay) return list;
  return applyCategoriesOverlay(list, overlay).filter((c) => c.is_active !== false);
}

export async function fetchSubcategories(categoryId?: number | unknown): Promise<Subcategory[]> {
  const numCategoryId = typeof categoryId === "number" ? categoryId : undefined;
  let customSubs: Subcategory[] = [];
  try {
    const stored = typeof window !== "undefined" ? localStorage.getItem("realz_custom_subcategories") : null;
    if (stored) customSubs = JSON.parse(stored);
  } catch {
    // Ignore
  }

  try {
    let query = supabase.from("subcategories").select("*").order("name", { ascending: true });
    if (numCategoryId) {
      query = query.eq("category_id", numCategoryId);
    }
    const { data, error } = await query;
    let baseList = data && data.length > 0 ? (data as Subcategory[]) : [];
    if (error || baseList.length === 0) {
      baseList = numCategoryId
        ? DEFAULT_SUBCATEGORIES.filter((s) => s.category_id === numCategoryId)
        : DEFAULT_SUBCATEGORIES;
    }

    if (customSubs.length > 0) {
      for (const cs of customSubs) {
        if (!baseList.some((s) => s.slug === cs.slug && s.category_id === cs.category_id)) {
          if (!numCategoryId || cs.category_id === numCategoryId) {
            baseList.push(cs);
          }
        }
      }
    }

    const overlay = getDraftOverlayForPreview();
    return overlay ? applySubcategoriesOverlay(baseList, overlay, numCategoryId) : baseList;
  } catch {
    let fallback = numCategoryId
      ? DEFAULT_SUBCATEGORIES.filter((s) => s.category_id === numCategoryId)
      : DEFAULT_SUBCATEGORIES;
    if (customSubs.length > 0) {
      for (const cs of customSubs) {
        if (!fallback.some((s) => s.slug === cs.slug && s.category_id === cs.category_id)) {
          if (!numCategoryId || cs.category_id === numCategoryId) {
            fallback.push(cs);
          }
        }
      }
    }
    return fallback;
  }
}

export async function fetchProducts(): Promise<Product[]> {
  const { data, error } = await supabase
    .from("products")
    .select("*, categories(is_active)")
    .order("id", { ascending: true });

  if (error) throw error;
  type ProductWithCategory = Product & { categories?: { is_active?: boolean | null } | null };
  const list = ((data as ProductWithCategory[]) || []).filter((p) => {
    if (p.is_active === false) return false;
    if (p.status && p.status !== "published") return false;
    if (p.categories && p.categories.is_active === false) return false;
    return true;
  });

  const overlay = getDraftOverlayForPreview();
  return overlay ? applyStorefrontProductsOverlay(list, overlay) : list;
}

export async function fetchFeaturedProducts(): Promise<Product[]> {
  const all = await fetchProducts();
  return all.slice(0, 16);
}

export async function fetchProduct(id: number): Promise<Product> {
  const { data, error } = await supabase.from("products").select("*").eq("id", id).single();

  if (error) throw error;
  return data as Product;
}

export async function fetchTrendingStickerIds(): Promise<number[]> {
  const overlay = getDraftOverlayForPreview();
  if (overlay?.trendingIds !== null && overlay?.trendingIds !== undefined) {
    return overlay.trendingIds;
  }

  try {
    // 1. Try Supabase
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { data } = await (supabase as any)
      .from("sticker_packs")
      .select("sticker_ids")
      .or("id.eq.pack_trending_picks,slug.eq.trending-picks")
      .maybeSingle();

    if (data?.sticker_ids && Array.isArray(data.sticker_ids) && data.sticker_ids.length > 0) {
      return data.sticker_ids.map(Number);
    }
  } catch {
    // Fallback to local storage
  }

  try {
    const raw = typeof window !== "undefined" ? localStorage.getItem("realz_sticker_packs_v1") : null;
    if (raw) {
      const packs = JSON.parse(raw);
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const t = packs.find((p: any) => p.id === "pack_trending_picks" || p.slug === "trending-picks");
      if (t && Array.isArray(t.sticker_ids) && t.sticker_ids.length > 0) {
        return t.sticker_ids.map(Number);
      }
    }
  } catch {
    // Ignore
  }

  return [];
}

export async function fetchShowcaseStickerIds(): Promise<number[]> {
  const overlay = getDraftOverlayForPreview();
  if (overlay?.showcaseIds !== null && overlay?.showcaseIds !== undefined) {
    return overlay.showcaseIds;
  }

  try {
    // 1. Try Supabase
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { data } = await (supabase as any)
      .from("sticker_packs")
      .select("sticker_ids")
      .or("id.eq.pack_put_them_everywhere,slug.eq.put-them-everywhere")
      .maybeSingle();

    if (data?.sticker_ids && Array.isArray(data.sticker_ids) && data.sticker_ids.length > 0) {
      return data.sticker_ids.map(Number);
    }
  } catch {
    // Fallback to local storage
  }

  try {
    const raw = typeof window !== "undefined" ? localStorage.getItem("realz_sticker_packs_v1") : null;
    if (raw) {
      const packs = JSON.parse(raw);
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const s = packs.find((p: any) => p.id === "pack_put_them_everywhere" || p.slug === "put-them-everywhere");
      if (s && Array.isArray(s.sticker_ids) && s.sticker_ids.length > 0) {
        return s.sticker_ids.map(Number);
      }
    }
  } catch {
    // Ignore
  }

  return [];
}

export type StickerPack = {
  id: string;
  title: string;
  slug: string;
  description?: string | null;
  badge?: string | null;
  price?: number | null;
  status?: string;
  sticker_ids: number[];
};

export async function fetchStickerPacks(): Promise<StickerPack[]> {
  try {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { data } = await (supabase as any)
      .from("sticker_packs")
      .select("*")
      .eq("status", "published");
    if (data && Array.isArray(data)) {
      const overlay = getDraftOverlayForPreview();
      if (!overlay) return data as StickerPack[];
      return applyPacksOverlay(data as StickerPack[], overlay).filter((p) => p.status === "published");
    }
  } catch {
    // Fallback
  }
  return [];
}


