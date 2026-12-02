import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  Package,
  Truck,
  FolderTree,
  Layers,
  TrendingUp,
} from "lucide-react";
import {
  fetchAdminStats,
  fetchExecutiveFinancials,
  fetchSalesTrends,
  fetchTopSellingBreakdown,
} from "@/lib/admin-api";
import { formatPrice } from "@/lib/pricing";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
} from "recharts";
import { cn } from "@/lib/utils";

type TopTab = "products" | "categories" | "packs";

export default function AdminOverview() {
  const queryClient = useQueryClient();
  const [topTab, setTopTab] = useState<TopTab>("products");

  const { data: stats, isLoading: statsLoading } = useQuery({
    queryKey: ["admin", "stats"],
    queryFn: fetchAdminStats,
    refetchInterval: 30_000,
  });

  const { data: financials, isLoading: finLoading } = useQuery({
    queryKey: ["admin-executive-financials"],
    queryFn: fetchExecutiveFinancials,
    refetchInterval: 60_000,
  });

  const { data: topSelling, isLoading: topLoading } = useQuery({
    queryKey: ["admin", "top-selling"],
    queryFn: fetchTopSellingBreakdown,
    refetchInterval: 60_000,
  });

  const { data: trends, isLoading: trendsLoading } = useQuery({
    queryKey: ["admin", "sales-trends"],
    queryFn: fetchSalesTrends,
  });

  // Realtime Supabase Channel for orders, categories, and products
  useEffect(() => {
    const channel = supabase
      .channel("admin-overview-realtime")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "orders" },
        (payload) => {
          if (payload.eventType === "INSERT") {
            toast.info("New incoming order!", {
              description: `From ${payload.new?.customer_name || "Customer"} (${formatPrice(Number(payload.new?.total_price) || 0)})`,
            });
          }
          queryClient.invalidateQueries({ queryKey: ["admin", "stats"] });
          queryClient.invalidateQueries({ queryKey: ["admin-executive-financials"] });
          queryClient.invalidateQueries({ queryKey: ["admin", "top-selling"] });
          queryClient.invalidateQueries({ queryKey: ["admin", "sales-trends"] });
        },
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "categories" },
        () => {
          queryClient.invalidateQueries({ queryKey: ["admin", "stats"] });
          queryClient.invalidateQueries({ queryKey: ["admin-categories"] });
          queryClient.invalidateQueries({ queryKey: ["categories"] });
        },
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "products" },
        () => {
          queryClient.invalidateQueries({ queryKey: ["admin", "stats"] });
          queryClient.invalidateQueries({ queryKey: ["admin-products"] });
          queryClient.invalidateQueries({ queryKey: ["products"] });
        },
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [queryClient]);

  const avgStickersPerOrder =
    financials && financials.totalOrders > 0
      ? Math.round(financials.totalStickersSold / financials.totalOrders)
      : 0;

  return (
    <div className="space-y-6 max-w-[1600px] mx-auto">
      {/* Top Bar */}
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-2.5">
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            Operational Overview
          </h1>
          <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-medium bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
            <span className="relative flex h-1.5 w-1.5">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-1.5 w-1.5 bg-emerald-500"></span>
            </span>
            Realtime Sync
          </span>
        </div>
      </div>

      {/* 4-Column KPI Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        {/* 1. Live Vinyl SKUs */}
        <div className="rounded-xl border border-white/[0.06] bg-[#0e0f1b] p-4 flex flex-col justify-between">
          <div>
            <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              Live Vinyl SKUs
            </span>
            <div className="mt-2 text-2xl sm:text-3xl font-bold text-foreground tabular-nums">
              {statsLoading ? "—" : stats?.activeProducts ?? 0}
            </div>
          </div>
          <div className="mt-3 pt-2.5 border-t border-white/[0.04] flex items-center justify-between text-xs text-muted-foreground">
            <span>{stats?.draftProducts ?? 0} drafts staged</span>
            <Link
              to="/admin/products"
              className="text-xs font-medium text-primary hover:underline flex items-center gap-1"
            >
              <span>Catalogue</span>
              <ArrowRight className="h-3 w-3" />
            </Link>
          </div>
        </div>

        {/* 2. Gross Sales */}
        <div className="rounded-xl border border-white/[0.06] bg-[#0e0f1b] p-4 flex flex-col justify-between">
          <div>
            <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              Gross Sales
            </span>
            <div className="mt-2 text-2xl sm:text-3xl font-bold text-foreground tabular-nums">
              {finLoading ? "—" : formatPrice(financials?.totalRevenue ?? 0)}
            </div>
          </div>
          <div className="mt-3 pt-2.5 border-t border-white/[0.04] flex items-center justify-between text-xs text-muted-foreground">
            <span>From {financials?.totalOrders ?? 0} orders</span>
            <Link
              to="/admin/orders"
              className="text-xs font-medium text-emerald-400 hover:underline flex items-center gap-1"
            >
              <span>Orders</span>
              <ArrowRight className="h-3 w-3" />
            </Link>
          </div>
        </div>

        {/* 3. Total Stickers Sold */}
        <div className="rounded-xl border border-white/[0.06] bg-[#0e0f1b] p-4 flex flex-col justify-between">
          <div>
            <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              Total Stickers Sold
            </span>
            <div className="mt-2 text-2xl sm:text-3xl font-bold text-foreground tabular-nums">
              {finLoading ? "—" : financials?.totalStickersSold ?? 0}
            </div>
          </div>
          <div className="mt-3 pt-2.5 border-t border-white/[0.04] flex items-center justify-between text-xs text-muted-foreground">
            <span>Avg order: {avgStickersPerOrder} stickers</span>
          </div>
        </div>

        {/* 4. Gross Profit & Margin (BI) */}
        <div className="rounded-xl border border-white/[0.06] bg-[#0e0f1b] p-4 flex flex-col justify-between">
          <div>
            <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              Gross Profit &amp; Margin
            </span>
            <div className="mt-2 text-2xl sm:text-3xl font-bold text-emerald-400 tabular-nums">
              {finLoading ? "—" : formatPrice(financials?.totalGrossProfit ?? 0)}
            </div>
          </div>
          <div className="mt-3 pt-2.5 border-t border-white/[0.04] flex items-center justify-between text-xs text-muted-foreground">
            <span className="text-emerald-400 font-medium">
              {finLoading ? "—" : `${financials?.grossMarginPercentage ?? 0}% margin`}
            </span>
            <span>COGS {finLoading ? "—" : formatPrice(financials?.totalCogs ?? 0)}</span>
          </div>
        </div>
      </div>

      {/* Asymmetric Main Section: 2/3 Top Selling + 1/3 Telemetry & Quick Links */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left Column (2/3 width): Top Selling Products / Categories / Packs */}
        <div className="lg:col-span-8">
          <div className="rounded-xl border border-white/[0.06] bg-[#0e0f1b] p-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-white/[0.06]">
              <h3 className="text-sm font-semibold text-foreground flex items-center gap-2">
                <TrendingUp className="h-4 w-4 text-primary" />
                <span>Top Selling</span>
              </h3>

              <div className="flex items-center gap-1">
                {(
                  [
                    { key: "products", label: "Products" },
                    { key: "categories", label: "Categories" },
                    { key: "packs", label: "Packs" },
                  ] as const
                ).map((t) => (
                  <button
                    key={t.key}
                    type="button"
                    onClick={() => setTopTab(t.key)}
                    className={cn(
                      "px-2.5 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer",
                      topTab === t.key
                        ? "bg-white/[0.1] text-foreground font-semibold"
                        : "text-muted-foreground hover:text-foreground hover:bg-white/[0.04]",
                    )}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
            </div>

            {topLoading ? (
              <div className="py-16 text-center text-xs text-muted-foreground">
                Loading top sellers…
              </div>
            ) : topTab === "products" ? (
              topSelling?.topProducts && topSelling.topProducts.length > 0 ? (
                <div className="divide-y divide-white/[0.04] pt-2">
                  {topSelling.topProducts.map((item, idx) => (
                    <div
                      key={item.id}
                      className="py-3 flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="w-5 text-xs font-mono font-bold text-muted-foreground">
                          #{idx + 1}
                        </span>
                        {item.imageUrl ? (
                          <img
                            src={item.imageUrl}
                            alt={item.title}
                            className="w-9 h-9 rounded-md object-contain bg-[#070810] border border-white/[0.06] p-1 shrink-0"
                          />
                        ) : (
                          <div className="w-9 h-9 rounded-md bg-[#070810] border border-white/[0.06] shrink-0" />
                        )}
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-foreground truncate">
                            {item.title}
                          </div>
                          <div className="text-[11px] text-muted-foreground">
                            {item.categoryName}
                          </div>
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <div className="text-xs font-mono font-semibold text-foreground tabular-nums">
                          {formatPrice(item.revenue)}
                        </div>
                        <div className="text-[11px] text-muted-foreground font-mono">
                          {item.unitsSold} sold
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="py-14 text-center text-xs text-muted-foreground">
                  No product sales recorded yet.
                </div>
              )
            ) : topTab === "categories" ? (
              topSelling?.topCategories && topSelling.topCategories.length > 0 ? (
                <div className="divide-y divide-white/[0.04] pt-2">
                  {topSelling.topCategories.map((cat, idx) => (
                    <div
                      key={cat.id}
                      className="py-3 flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="w-5 text-xs font-mono font-bold text-muted-foreground">
                          #{idx + 1}
                        </span>
                        <div className="w-8 h-8 rounded-md bg-white/[0.03] border border-white/[0.06] flex items-center justify-center shrink-0">
                          <FolderTree className="w-4 h-4 text-muted-foreground" />
                        </div>
                        <div className="text-xs font-semibold text-foreground truncate">
                          {cat.name}
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <div className="text-xs font-mono font-semibold text-foreground tabular-nums">
                          {formatPrice(cat.revenue)}
                        </div>
                        <div className="text-[11px] text-muted-foreground font-mono">
                          {cat.unitsSold} units sold
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="py-14 text-center text-xs text-muted-foreground">
                  No category sales recorded yet.
                </div>
              )
            ) : topSelling?.topPacks && topSelling.topPacks.length > 0 ? (
              <div className="divide-y divide-white/[0.04] pt-2">
                {topSelling.topPacks.map((pk, idx) => (
                  <div
                    key={pk.id}
                    className="py-3 flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="w-5 text-xs font-mono font-bold text-muted-foreground">
                        #{idx + 1}
                      </span>
                      <div className="w-8 h-8 rounded-md bg-white/[0.03] border border-white/[0.06] flex items-center justify-center shrink-0">
                        <Package className="w-4 h-4 text-muted-foreground" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-foreground truncate">
                          {pk.title}
                        </div>
                        <div className="text-[11px] text-muted-foreground">
                          {pk.stickerCount} stickers
                        </div>
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="text-xs font-mono font-semibold text-foreground tabular-nums">
                        {formatPrice(pk.revenue)}
                      </div>
                      <div className="text-[11px] text-muted-foreground font-mono">
                        {pk.unitsSold} sold
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="py-14 text-center text-xs text-muted-foreground">
                No pack sales recorded yet.
              </div>
            )}
          </div>
        </div>

        {/* Right Column (1/3 width): Revenue Dynamics + Studio Quick Links */}
        <div className="lg:col-span-4 space-y-4">
          {/* Revenue Dynamics Chart Card */}
          <div className="rounded-xl border border-white/[0.06] bg-[#0e0f1b] p-5">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-semibold text-foreground">Revenue Dynamics</h3>
              <span className="text-[10px] font-mono text-muted-foreground bg-white/[0.04] px-2 py-0.5 rounded border border-white/[0.06]">
                KES
              </span>
            </div>

            <div className="h-44 w-full">
              {trendsLoading ? (
                <div className="h-full w-full flex items-center justify-center text-xs text-muted-foreground">
                  Loading sales telemetry…
                </div>
              ) : trends && trends.length > 0 && trends.some((t) => t.revenue > 0) ? (
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart
                    data={trends}
                    margin={{ top: 8, right: 8, left: 0, bottom: 0 }}
                  >
                    <defs>
                      <linearGradient id="orderGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop
                          offset="5%"
                          stopColor="oklch(0.58 0.25 285)"
                          stopOpacity={0.25}
                        />
                        <stop
                          offset="95%"
                          stopColor="oklch(0.58 0.25 285)"
                          stopOpacity={0}
                        />
                      </linearGradient>
                    </defs>
                    <XAxis
                      dataKey="date"
                      stroke="rgba(255,255,255,0.25)"
                      fontSize={10}
                      tickLine={false}
                      axisLine={false}
                    />
                    <YAxis
                      stroke="rgba(255,255,255,0.25)"
                      fontSize={10}
                      tickLine={false}
                      axisLine={false}
                      tickFormatter={(v) => `${v}`}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "#090a13",
                        borderColor: "rgba(255,255,255,0.1)",
                        borderRadius: "8px",
                        fontSize: "11px",
                        color: "#ffffff",
                        boxShadow: "0 4px 12px rgba(0,0,0,0.5)",
                      }}
                      formatter={(val) => [
                        `${formatPrice(Number(val))}`,
                        "Revenue",
                      ]}
                    />
                    <Area
                      type="monotone"
                      dataKey="revenue"
                      stroke="oklch(0.58 0.25 285)"
                      strokeWidth={2}
                      fillOpacity={1}
                      fill="url(#orderGrad)"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              ) : (
                <div className="h-full w-full flex flex-col items-center justify-center text-center p-4 text-muted-foreground border border-dashed border-white/[0.06] rounded-lg">
                  <p className="text-[11px] text-muted-foreground max-w-[220px]">
                    No completed orders yet. Revenue trends will appear here once orders are fulfilled.
                  </p>
                  <Link
                    to="/admin/orders"
                    className="inline-flex items-center gap-1 text-xs text-primary hover:underline mt-2 font-medium"
                  >
                    <span>View Orders</span>
                    <ArrowRight className="h-3 w-3" />
                  </Link>
                </div>
              )}
            </div>
          </div>

          {/* Studio Quick Links */}
          <div className="rounded-xl border border-white/[0.06] bg-[#0e0f1b] p-5 space-y-3">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Studio Quick Links
            </h4>

            <div className="grid grid-cols-2 gap-2">
              <Link
                to="/admin/products"
                className="p-3 rounded-lg border border-white/[0.06] bg-white/[0.02] hover:bg-white/[0.05] transition-colors flex flex-col justify-between"
              >
                <Layers className="h-4 w-4 text-muted-foreground mb-1.5" />
                <div>
                  <div className="text-xs font-semibold text-foreground">Stickers</div>
                  <div className="text-[10px] text-muted-foreground">
                    {stats?.activeProducts ?? 0} active
                  </div>
                </div>
              </Link>

              <Link
                to="/admin/products"
                className="p-3 rounded-lg border border-white/[0.06] bg-white/[0.02] hover:bg-white/[0.05] transition-colors flex flex-col justify-between"
              >
                <FolderTree className="h-4 w-4 text-muted-foreground mb-1.5" />
                <div>
                  <div className="text-xs font-semibold text-foreground">Categories</div>
                  <div className="text-[10px] text-muted-foreground">
                    {stats?.totalCategories ?? 0} folders
                  </div>
                </div>
              </Link>

              <Link
                to="/admin/packs"
                className="p-3 rounded-lg border border-white/[0.06] bg-white/[0.02] hover:bg-white/[0.05] transition-colors flex flex-col justify-between"
              >
                <Package className="h-4 w-4 text-muted-foreground mb-1.5" />
                <div>
                  <div className="text-xs font-semibold text-foreground">Sticker Packs</div>
                  <div className="text-[10px] text-muted-foreground">Bundles &amp; Drops</div>
                </div>
              </Link>

              <Link
                to="/admin/orders?status=processing"
                className="p-3 rounded-lg border border-white/[0.06] bg-white/[0.02] hover:bg-white/[0.05] transition-colors flex flex-col justify-between"
              >
                <Truck className="h-4 w-4 text-muted-foreground mb-1.5" />
                <div>
                  <div className="text-xs font-semibold text-foreground">Cutting/Transit</div>
                  <div className="text-[10px] text-muted-foreground">Active run</div>
                </div>
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
