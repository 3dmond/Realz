import type { AdminCategory, AdminOrder, AdminProduct, StickerPack } from "@/lib/admin-api";
import type { Category, Product, Subcategory } from "@/lib/queries";
import type { ImageValidationResult } from "@/lib/storage-service";

export type StagedScope =
  | "stickers"
  | "categories"
  | "packs"
  | "trending"
  | "orders"
  | "inventory"
  | "storage";

export interface CommitContext {
  productIdMap: Map<number, number>;
  categoryIdMap: Map<number, number>;
  subcategoryIdMap: Map<number, number>;
  packIdMap: Map<string, string>;
  blobUrlMap: Map<string, { publicUrl: string; storageKey: string }>;
  resolveProductId: (id: number) => number;
  resolveCategoryId: (id: number) => number;
  resolveSubcategoryId: (id: number | null | undefined) => number | null | undefined;
  resolvePackId: (id: string) => string;
  resolveImageUrl: (url: string, fallbackKey?: string | null) => { image_url: string; image_storage_key?: string | null };
}

export interface StagedChange {
  id: string;
  type: string;
  scope: StagedScope;
  label: string;
  createdAt: string;
  /** Applied synchronously to build the preview overlay */
  applyOverlay: (overlay: DraftOverlay) => void;
  /** Executed against Supabase when user clicks Confirm */
  commit: (ctx: CommitContext) => Promise<void>;
}

export interface DraftOverlay {
  productsCreated: AdminProduct[];
  productsUpdated: Record<number, Partial<AdminProduct>>;
  productsDeleted: Set<number>;
  emptyBinActive: boolean;

  categoriesCreated: AdminCategory[];
  categoriesUpdated: Record<number, Partial<AdminCategory>>;
  categoriesDeleted: Set<number>;

  subcategoriesCreated: Subcategory[];
  subcategoriesDeleted: Set<number>;

  packsCreated: StickerPack[];
  packsUpdated: Record<string, Partial<StickerPack>>;
  packsDeleted: Set<string>;

  trendingIds: number[] | null;
  showcaseIds: number[] | null;

  ordersUpdatedStatus: Record<string, string>;
}

const DRAFT_STORAGE_KEY = "realz_admin_draft_overlay_v1";

function createEmptyOverlay(): DraftOverlay {
  return {
    productsCreated: [],
    productsUpdated: {},
    productsDeleted: new Set<number>(),
    emptyBinActive: false,
    categoriesCreated: [],
    categoriesUpdated: {},
    categoriesDeleted: new Set<number>(),
    subcategoriesCreated: [],
    subcategoriesDeleted: new Set<number>(),
    packsCreated: [],
    packsUpdated: {},
    packsDeleted: new Set<string>(),
    trendingIds: null,
    showcaseIds: null,
    ordersUpdatedStatus: {},
  };
}

class AdminStagingManager {
  private changes: StagedChange[] = [];
  private listeners = new Set<() => void>();
  private committing = false;
  private tempIdSeq = -1000;
  private cachedOverlay: DraftOverlay = createEmptyOverlay();

  /** Next unique negative temporary ID for staged entities */
  nextTempId(): number {
    this.tempIdSeq -= 1;
    return this.tempIdSeq;
  }

  /** Whether we are currently executing real Supabase commits */
  isCommitting(): boolean {
    return this.committing;
  }

  /** Whether staging interception is active (true inside /admin unless committing) */
  shouldStage(): boolean {
    if (this.committing) return false;
    if (typeof window !== "undefined" && !window.location.pathname.startsWith("/admin")) {
      return false;
    }
    return true;
  }

  getChanges(): StagedChange[] {
    return this.changes;
  }

  getCount(): number {
    return this.changes.length;
  }

  getOverlay(): DraftOverlay {
    return this.cachedOverlay;
  }

  subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private rebuildOverlay() {
    const overlay = createEmptyOverlay();
    for (const chg of this.changes) {
      try {
        chg.applyOverlay(overlay);
      } catch (err) {
        console.warn("[AdminStaging] Failed to apply overlay for", chg.id, err);
      }
    }
    this.cachedOverlay = overlay;
    this.syncOverlayToSessionStorage(overlay);
    this.emit();
  }

  private emit() {
    for (const l of this.listeners) {
      l();
    }
    if (typeof window !== "undefined") {
      window.dispatchEvent(new CustomEvent("realz_staging_updated", { detail: { count: this.changes.length } }));
    }
  }

  private syncOverlayToSessionStorage(overlay: DraftOverlay) {
    if (typeof window === "undefined") return;
    try {
      if (this.changes.length === 0) {
        sessionStorage.removeItem(DRAFT_STORAGE_KEY);
        return;
      }
      const serializable = {
        productsCreated: overlay.productsCreated,
        productsUpdated: overlay.productsUpdated,
        productsDeleted: Array.from(overlay.productsDeleted),
        emptyBinActive: overlay.emptyBinActive,
        categoriesCreated: overlay.categoriesCreated,
        categoriesUpdated: overlay.categoriesUpdated,
        categoriesDeleted: Array.from(overlay.categoriesDeleted),
        subcategoriesCreated: overlay.subcategoriesCreated,
        subcategoriesDeleted: Array.from(overlay.subcategoriesDeleted),
        packsCreated: overlay.packsCreated,
        packsUpdated: overlay.packsUpdated,
        packsDeleted: Array.from(overlay.packsDeleted),
        trendingIds: overlay.trendingIds,
        showcaseIds: overlay.showcaseIds,
        ordersUpdatedStatus: overlay.ordersUpdatedStatus,
      };
      sessionStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(serializable));
    } catch {
      // Ignore storage quota errors
    }
  }

  stage(change: Omit<StagedChange, "id" | "createdAt">): StagedChange {
    const full: StagedChange = {
      ...change,
      id: `chg_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      createdAt: new Date().toISOString(),
    };
    this.changes = [...this.changes, full];
    this.rebuildOverlay();
    return full;
  }

  removeChange(id: string) {
    this.changes = this.changes.filter((c) => c.id !== id);
    this.rebuildOverlay();
  }

  discardAll() {
    this.changes = [];
    this.rebuildOverlay();
  }

  async commitAll(onProgress?: (done: number, total: number, currentLabel: string) => void): Promise<number> {
    if (this.changes.length === 0) return 0;
    this.committing = true;
    const total = this.changes.length;
    let applied = 0;

    const ctx: CommitContext = {
      productIdMap: new Map(),
      categoryIdMap: new Map(),
      subcategoryIdMap: new Map(),
      packIdMap: new Map(),
      blobUrlMap: new Map(),
      resolveProductId: (id: number) => ctx.productIdMap.get(id) ?? id,
      resolveCategoryId: (id: number) => ctx.categoryIdMap.get(id) ?? id,
      resolveSubcategoryId: (id: number | null | undefined) => {
        if (id == null) return id;
        return ctx.subcategoryIdMap.get(id) ?? id;
      },
      resolvePackId: (id: string) => ctx.packIdMap.get(id) ?? id,
      resolveImageUrl: (url: string, fallbackKey?: string | null) => {
        const mapped = ctx.blobUrlMap.get(url);
        if (mapped) {
          return { image_url: mapped.publicUrl, image_storage_key: mapped.storageKey };
        }
        return { image_url: url, image_storage_key: fallbackKey };
      },
    };

    try {
      const queue = [...this.changes];
      for (let i = 0; i < queue.length; i++) {
        const chg = queue[i];
        onProgress?.(i, total, chg.label);
        await chg.commit(ctx);
        applied += 1;
        // Remove each succeeded change incrementally so partial failure preserves remaining ones
        this.changes = this.changes.filter((c) => c.id !== chg.id);
      }
      onProgress?.(total, total, "Finalizing...");
      this.rebuildOverlay();
      return applied;
    } catch (err) {
      this.rebuildOverlay();
      throw err;
    } finally {
      this.committing = false;
    }
  }
}

export const adminStaging = new AdminStagingManager();

/** Read serialized overlay for same-origin ?preview=draft iframe */
export function getDraftOverlayForPreview(): DraftOverlay | null {
  if (typeof window === "undefined") return null;
  const isPreview = new URLSearchParams(window.location.search).get("preview") === "draft";
  if (!isPreview) return null;

  try {
    const raw = sessionStorage.getItem(DRAFT_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return {
      productsCreated: parsed.productsCreated || [],
      productsUpdated: parsed.productsUpdated || {},
      productsDeleted: new Set<number>(parsed.productsDeleted || []),
      emptyBinActive: Boolean(parsed.emptyBinActive),
      categoriesCreated: parsed.categoriesCreated || [],
      categoriesUpdated: parsed.categoriesUpdated || {},
      categoriesDeleted: new Set<number>(parsed.categoriesDeleted || []),
      subcategoriesCreated: parsed.subcategoriesCreated || [],
      subcategoriesDeleted: new Set<number>(parsed.subcategoriesDeleted || []),
      packsCreated: parsed.packsCreated || [],
      packsUpdated: parsed.packsUpdated || {},
      packsDeleted: new Set<string>(parsed.packsDeleted || []),
      trendingIds: parsed.trendingIds ?? null,
      showcaseIds: parsed.showcaseIds ?? null,
      ordersUpdatedStatus: parsed.ordersUpdatedStatus || {},
    };
  } catch {
    return null;
  }
}

/** Helper to apply draft overlay to admin products */
export function applyAdminProductsOverlay(base: AdminProduct[], overlay: DraftOverlay): AdminProduct[] {
  let list = base
    .filter((p) => !overlay.productsDeleted.has(p.id))
    .filter((p) => !(overlay.emptyBinActive && (p.status === "archived" || p.is_active === false)))
    .map((p) => {
      const patch = overlay.productsUpdated[p.id];
      return patch ? { ...p, ...patch } : p;
    });

  for (const created of overlay.productsCreated) {
    if (overlay.productsDeleted.has(created.id)) continue;
    const patch = overlay.productsUpdated[created.id];
    const merged = patch ? { ...created, ...patch } : created;
    if (overlay.emptyBinActive && (merged.status === "archived" || merged.is_active === false)) continue;
    list = [merged, ...list];
  }

  return list;
}

/** Helper to apply draft overlay to storefront products */
export function applyStorefrontProductsOverlay(base: Product[], overlay: DraftOverlay): Product[] {
  const activeCatDeleted = overlay.categoriesDeleted;
  const list = base
    .filter((p) => !overlay.productsDeleted.has(p.id))
    .map((p) => {
      const patch = overlay.productsUpdated[p.id];
      return patch ? { ...p, ...patch } : p;
    })
    .filter((p) => {
      if (p.is_active === false) return false;
      if (p.status && p.status !== "published") return false;
      if (activeCatDeleted.has(p.category_id)) return false;
      const catPatch = overlay.categoriesUpdated[p.category_id];
      if (catPatch && catPatch.is_active === false) return false;
      return true;
    });

  for (const created of overlay.productsCreated) {
    if (overlay.productsDeleted.has(created.id)) continue;
    const patch = overlay.productsUpdated[created.id];
    const merged = patch ? { ...created, ...patch } : created;
    if (merged.is_active === false || (merged.status && merged.status !== "published")) continue;
    if (activeCatDeleted.has(merged.category_id)) continue;
    list.push(merged);
  }

  return list;
}

/** Helper to apply draft overlay to categories */
export function applyCategoriesOverlay<T extends Category | AdminCategory>(base: T[], overlay: DraftOverlay): T[] {
  const list = base
    .filter((c) => !overlay.categoriesDeleted.has(c.id))
    .map((c) => {
      const patch = overlay.categoriesUpdated[c.id];
      return patch ? ({ ...c, ...patch } as T) : c;
    });

  for (const created of overlay.categoriesCreated) {
    if (overlay.categoriesDeleted.has(created.id)) continue;
    const patch = overlay.categoriesUpdated[created.id];
    list.push((patch ? { ...created, ...patch } : created) as T);
  }
  return list;
}

/** Helper to apply draft overlay to subcategories */
export function applySubcategoriesOverlay(base: Subcategory[], overlay: DraftOverlay, categoryId?: number): Subcategory[] {
  const list = base
    .filter((s) => !overlay.subcategoriesDeleted.has(s.id))
    .concat(overlay.subcategoriesCreated.filter((s) => !overlay.subcategoriesDeleted.has(s.id)));
  if (typeof categoryId === "number") {
    return list.filter((s) => s.category_id === categoryId);
  }
  return list;
}

/** Helper to apply draft overlay to sticker packs */
export function applyPacksOverlay<T extends { id: string }>(base: T[], overlay: DraftOverlay): T[] {
  const list = base
    .filter((p) => !overlay.packsDeleted.has(p.id))
    .map((p) => {
      const patch = overlay.packsUpdated[p.id];
      return patch ? ({ ...p, ...patch } as T) : p;
    });

  for (const created of overlay.packsCreated) {
    if (overlay.packsDeleted.has(created.id)) continue;
    const patch = overlay.packsUpdated[created.id];
    list.unshift((patch ? { ...created, ...patch } : created) as unknown as T);
  }
  return list;
}

/** Helper to apply draft overlay to orders */
export function applyOrdersOverlay(base: AdminOrder[], overlay: DraftOverlay): AdminOrder[] {
  return base.map((o) => {
    const status = overlay.ordersUpdatedStatus[o.id];
    return status ? { ...o, status } : o;
  });
}

export type StagedUploadInfo = {
  blobUrl: string;
  storageKey: string;
  validation: ImageValidationResult;
};
