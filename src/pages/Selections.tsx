import { useState, useRef, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Minus, Plus, Trash2, ChevronLeft, ChevronRight } from "lucide-react";
import { z } from "zod";
import { useCart } from "@/store/cart";
import { STICKER_PRICE, DELIVERY_RATE, formatPrice, receiptTotals } from "@/lib/pricing";
import { supabase } from "@/integrations/supabase/client";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";

const checkoutSchema = z.object({
  customer_name: z.string().trim().min(2).max(100),
  customer_phone: z
    .string()
    .trim()
    .regex(/^\d{9}$/, "Phone number must be exactly 9 digits"),
  delivery_place: z.string().trim().min(8).max(500),
});

const RECEIPT_TOP = "url('data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSI4IiBoZWlnaHQ9IjQiPjxwb2x5Z29uIHBvaW50cz0iMCwwIDQsNCA4LDAiIGZpbGw9IiMwYTBiMTQiLz48L3N2Zz4=')";
const RECEIPT_BOTTOM = "url('data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSI4IiBoZWlnaHQ9IjQiPjxwb2x5Z29uIHBvaW50cz0iMCw0IDQsMCA4LDQiIGZpbGw9IiMwYTBiMTQiLz48L3N2Zz4=')";

type Confirmation = {
  customer_name: string;
  phone: string;
  delivery_place: string;
  totalQty: number;
  itemsTotal: number;
  delivery: number;
  total: number;
};

export default function Selections() {
  const itemsMap = useCart((s) => s.items);
  const items = Object.values(itemsMap);
  const setQty = useCart((s) => s.setQty);
  const remove = useCart((s) => s.remove);
  const clear = useCart((s) => s.clear);

  const totalQty = items.reduce((a, b) => a + b.quantity, 0);
  const { itemsTotal, delivery, total } = receiptTotals(totalQty);

  const scrollRef = useRef<HTMLDivElement>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);

  const checkScroll = () => {
    const el = scrollRef.current;
    if (!el) return;
    setCanScrollLeft(el.scrollLeft > 4);
    setCanScrollRight(el.scrollLeft < el.scrollWidth - el.clientWidth - 4);
  };

  useEffect(() => {
    checkScroll();
    window.addEventListener("resize", checkScroll);
    return () => window.removeEventListener("resize", checkScroll);
  }, [items.length]);

  const scrollByPage = (dir: 1 | -1) => {
    const el = scrollRef.current;
    if (!el) return;
    el.scrollBy({ left: dir * el.clientWidth, behavior: "smooth" });
  };

  // Continuous left-to-right strip: vertical wheel walks the wall sideways.
  const handleWallWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    const el = scrollRef.current;
    if (!el) return;
    if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
      el.scrollLeft += e.deltaY;
    }
  };

  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState<Confirmation | null>(null);
  const [form, setForm] = useState({ customer_name: "", customer_phone: "", delivery_place: "" });
  const navigate = useNavigate();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = checkoutSchema.safeParse(form);
    if (!parsed.success) {
      toast.error(parsed.error.issues[0]?.message ?? "Invalid form");
      return;
    }
    if (items.length === 0) {
      toast.error("Your receipt is empty");
      return;
    }
    setSubmitting(true);
    const receipt: Confirmation = {
      customer_name: parsed.data.customer_name,
      phone: "0" + parsed.data.customer_phone,
      delivery_place: parsed.data.delivery_place,
      totalQty,
      itemsTotal,
      delivery,
      total,
    };
    try {
      const orderItemsPayload = items.map((it) => ({
        product_id: it.id,
        quantity: it.quantity,
      }));

      // 1. Attempt authoritative atomic server RPC
      let orderCreated = false;
      try {
        const rpcFn = supabase.rpc as unknown as (
          fn: string,
          args: Record<string, unknown>,
        ) => Promise<{ data: unknown; error: Error | null }>;
        const { data: rpcOrder, error: rpcErr } = await rpcFn("create_verified_order", {
          p_customer_name: parsed.data.customer_name,
          p_customer_phone: receipt.phone,
          p_delivery_place: parsed.data.delivery_place,
          p_items: orderItemsPayload,
        });

        if (!rpcErr && rpcOrder) {
          orderCreated = true;
        }
      } catch {
        // Fall back to direct insertion
      }

      // 2. Direct table insert fallback if RPC not installed yet
      if (!orderCreated) {
        const { data: order, error: orderErr } = await supabase
          .from("orders")
          .insert({
            customer_name: parsed.data.customer_name,
            customer_phone: receipt.phone,
            delivery_place: parsed.data.delivery_place,
            total_price: total,
            status: "pending",
          })
          .select()
          .single();

        if (orderErr) throw orderErr;

        if (order) {
          const orderItems = items.map((it) => ({
            order_id: order.id,
            product_id: it.id,
            quantity: it.quantity,
            unit_price: STICKER_PRICE,
          }));

          const { error: itemsErr } = await supabase.from("order_items").insert(orderItems);

          if (itemsErr) throw itemsErr;
        }
      }

      clear();
      localStorage.removeItem("realz-cart");
      setSuccess(receipt);
    } catch (err) {
      console.error(err);
      toast.error("Could not place order. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  /* ------------------------------ Confirmed receipt ------------------------------ */
  if (success) {
    return (
      <div className="flex h-full w-full items-center justify-center overflow-y-auto bg-[#0a0b14] p-0 font-sans">
        <div className="relative my-auto w-full max-w-md bg-[#f4f4f5] font-mono text-black">
          <div className="absolute left-0 right-0 top-0 h-2 bg-repeat-x" style={{ backgroundImage: RECEIPT_TOP }} />
          <div className="flex flex-col gap-3 px-5 pb-6 pt-7">
            <div className="text-center">
              <p className="text-[11px] font-black uppercase tracking-[0.35em]">Receipt</p>
              <p className="mt-2 text-lg font-black uppercase tracking-tight">Confirmed</p>
            </div>

            <div className="mt-1 flex items-baseline justify-between border-b border-dashed border-black/40 pb-1 text-[11px] font-bold uppercase tracking-widest">
              <span>Name</span>
              <span className="text-sm font-black">{success.customer_name}</span>
            </div>
            <div className="flex items-baseline justify-between border-b border-dashed border-black/40 pb-1 text-[11px] font-bold uppercase tracking-widest">
              <span>Phone</span>
              <span className="text-sm font-black">{success.phone}</span>
            </div>
            <div className="flex items-baseline justify-between border-b border-dashed border-black/40 pb-1 text-[11px] font-bold uppercase tracking-widest">
              <span>Location</span>
              <span className="max-w-[60%] text-right text-sm font-black">{success.delivery_place}</span>
            </div>

            <div className="mt-1 flex items-baseline justify-between text-[11px] font-bold uppercase tracking-widest">
              <span>Stickers</span>
              <span className="text-sm font-black">{success.totalQty}</span>
            </div>
            <div className="flex items-baseline justify-between text-[11px] font-bold uppercase tracking-widest">
              <span>Subtotal</span>
              <span className="text-sm font-black">{formatPrice(success.itemsTotal)}</span>
            </div>
            <div className="flex items-baseline justify-between text-[11px] font-bold uppercase tracking-widest">
              <span>Delivery ({Math.round(DELIVERY_RATE * 100)}%)</span>
              <span className="text-sm font-black">{formatPrice(success.delivery)}</span>
            </div>
            <div className="mt-1 flex items-baseline justify-between border-t border-black pt-2">
              <span className="text-xs font-black uppercase tracking-widest">Total due</span>
              <span className="text-xl font-black tracking-tighter">{formatPrice(success.total)}</span>
            </div>

            <p className="mt-2 text-center text-[10px] font-bold uppercase tracking-[0.2em] text-black/60">
              We will call you within 10 minutes to confirm delivery.
            </p>

            <button
              type="button"
              onClick={() => navigate("/")}
              className="mt-2 w-full cursor-pointer border border-black bg-black py-3 text-[11px] font-black uppercase tracking-[0.3em] text-white transition-all hover:bg-white hover:text-black"
            >
              Explore more stickers
            </button>
          </div>
          <div className="absolute bottom-0 left-0 right-0 h-2 bg-repeat-x" style={{ backgroundImage: RECEIPT_BOTTOM }} />
        </div>
      </div>
    );
  }

  /* ------------------------------ Wall + receipt ------------------------------ */
  return (
    <div className="h-full w-full overflow-hidden bg-[#0a0b14] p-0 font-sans">
      <div className="mx-auto flex h-full w-full max-w-[1700px] flex-col overflow-hidden border border-white/10 lg:flex-row">
        {/* Sticker wall — one continuous strip, columns flow left to right */}
        <section className="relative flex h-[45vh] min-h-0 w-full flex-col overflow-hidden p-3 md:p-5 lg:h-full lg:flex-1">
          {items.length === 0 ? (
            <div className="flex flex-1 flex-col items-center justify-center gap-4 px-6 text-center">
              <p className="text-micro text-muted-foreground">EMPTY</p>
              <h2 className="text-2xl font-black uppercase tracking-tight">Nothing here yet.</h2>
              <p className="text-sm font-medium text-muted-foreground">Pick a few stickers from the catalog.</p>
              <Link
                to="/"
                className="mt-2 border border-primary bg-primary/10 px-8 py-3 text-[11px] font-black uppercase tracking-[0.25em] text-primary transition-all hover:bg-primary hover:text-primary-foreground"
              >
                Browse stickers
              </Link>
            </div>
          ) : (
            <>
              {canScrollLeft && (
                <button
                  type="button"
                  onClick={() => scrollByPage(-1)}
                  aria-label="Scroll wall left"
                  className="absolute left-1 top-1/2 z-40 -translate-y-1/2 md:left-2 cursor-pointer rounded-full border border-white/10 bg-black/70 p-2.5 text-white shadow-xl backdrop-blur-md transition-all hover:scale-110 hover:bg-primary"
                >
                  <ChevronLeft className="h-5 w-5" />
                </button>
              )}
              {canScrollRight && (
                <button
                  type="button"
                  onClick={() => scrollByPage(1)}
                  aria-label="Scroll wall right"
                  className="absolute right-1 top-1/2 z-40 -translate-y-1/2 md:right-2 cursor-pointer rounded-full border border-white/10 bg-black/70 p-2.5 text-white shadow-xl backdrop-blur-md transition-all hover:scale-110 hover:bg-primary"
                >
                  <ChevronRight className="h-5 w-5" />
                </button>
              )}

              <div
                ref={scrollRef}
                onScroll={checkScroll}
                onWheel={handleWallWheel}
                className="wall-grid w-full overflow-x-auto overflow-y-hidden overscroll-x-contain scroll-smooth"
              >
                {items.map((it) => (
                  <div key={it.id} className="group relative flex min-w-0 items-center justify-center">
                    <Link
                      to={`/product/${it.id}`}
                      className="relative z-10 flex h-full w-full items-center justify-center"
                    >
                      {it.image_url ? (
                        <img
                          src={it.image_url}
                          alt={it.title}
                          loading="lazy"
                          className="max-h-full max-w-full select-none object-contain p-2 drop-shadow-2xl transition-transform duration-300 group-hover:scale-105 md:p-3"
                        />
                      ) : (
                        <div className="h-full w-full animate-pulse rounded-lg bg-white/5" />
                      )}
                    </Link>

                    <div className="pointer-events-none absolute inset-0 z-20 flex flex-col justify-between opacity-0 transition-opacity duration-200 group-hover:opacity-100">
                      <div className="flex items-center justify-between">
                        <span className="pointer-events-auto select-none rounded bg-black px-1.5 py-0.5 text-[10px] font-black text-white">
                          {it.quantity}x
                        </span>
                        <button
                          onClick={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            remove(it.id);
                          }}
                          className="pointer-events-auto grid h-6 w-6 cursor-pointer place-items-center rounded bg-red-600 text-white transition-all hover:bg-red-500"
                          aria-label="Remove item"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </div>
                      <div className="flex items-center justify-between">
                        <button
                          onClick={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            setQty(it.id, it.quantity - 1);
                          }}
                          className="pointer-events-auto grid h-6 w-6 cursor-pointer place-items-center rounded border border-white/20 bg-black text-white transition-all hover:bg-white hover:text-black"
                          aria-label="Decrease quantity"
                        >
                          <Minus className="h-3 w-3" />
                        </button>
                        <button
                          onClick={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            setQty(it.id, it.quantity + 1);
                          }}
                          className="pointer-events-auto grid h-6 w-6 cursor-pointer place-items-center rounded border border-white/20 bg-black text-white transition-all hover:bg-white hover:text-black"
                          aria-label="Increase quantity"
                        >
                          <Plus className="h-3 w-3" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
        </section>

        {/* Pricing + checkout: one receipt */}
        <section className="flex min-h-0 w-full flex-1 flex-col overflow-y-auto border-t border-white/10 bg-[#0c0d16] lg:h-full lg:w-[420px] lg:flex-none lg:border-l lg:border-t-0">
          <form onSubmit={handleSubmit} className="relative flex flex-col bg-[#f4f4f5] font-mono text-black">
            <div className="absolute left-0 right-0 top-0 h-2 bg-repeat-x" style={{ backgroundImage: RECEIPT_TOP }} />

            <div className="flex flex-col gap-2.5 px-5 pb-6 pt-7">
              <div className="text-center">
                <p className="text-[11px] font-black uppercase tracking-[0.35em]">Realz Receipt</p>
                <p className="mt-1 text-[9px] font-bold uppercase tracking-[0.18em] text-black/50">
                  Confirming your order confirms this receipt
                </p>
              </div>

              {/* Pricing */}
              <div className="mt-1 flex items-baseline justify-between border-b border-dashed border-black/40 pb-1 text-[11px] font-bold uppercase tracking-widest">
                <span>Stickers</span>
                <span className="text-sm font-black">{totalQty}</span>
              </div>
              <div className="flex items-baseline justify-between border-b border-dashed border-black/40 pb-1 text-[11px] font-bold uppercase tracking-widest">
                <span>Price per sticker</span>
                <span className="text-sm font-black">{formatPrice(STICKER_PRICE)}</span>
              </div>
              <div className="flex items-baseline justify-between border-b border-dashed border-black/40 pb-1 text-[11px] font-bold uppercase tracking-widest">
                <span>Subtotal</span>
                <span className="text-sm font-black">{formatPrice(itemsTotal)}</span>
              </div>
              <div className="flex items-baseline justify-between border-b border-dashed border-black/40 pb-1 text-[11px] font-bold uppercase tracking-widest">
                <span>Delivery ({Math.round(DELIVERY_RATE * 100)}%)</span>
                <span className="text-sm font-black">{formatPrice(delivery)}</span>
              </div>
              <div className="mt-1 flex items-baseline justify-between border-t border-black pt-2">
                <span className="text-xs font-black uppercase tracking-widest">Total due</span>
                <span className="text-xl font-black tracking-tighter">{formatPrice(total)}</span>
              </div>

              {/* Customer details on the receipt */}
              <div className="mt-2 flex flex-col gap-2">
                <label className="flex flex-col gap-0.5">
                  <span className="text-[9px] font-black uppercase tracking-[0.25em] text-black/60">Name</span>
                  <Input
                    value={form.customer_name}
                    onChange={(e) => setForm({ ...form, customer_name: e.target.value })}
                    placeholder="Full name"
                    className="h-auto rounded-none border-0 border-b border-dashed border-black/40 bg-transparent px-0 py-1 text-sm font-bold uppercase tracking-wide text-black shadow-none placeholder:font-normal placeholder:normal-case placeholder:text-black/30 focus-visible:ring-0"
                  />
                </label>

                <label className="flex flex-col gap-0.5">
                  <span className="text-[9px] font-black uppercase tracking-[0.25em] text-black/60">Phone</span>
                  <div className="flex items-center border-b border-dashed border-black/40">
                    <span className="mr-1 select-none text-sm font-bold">0</span>
                    <Input
                      value={form.customer_phone}
                      onChange={(e) => {
                        const val = e.target.value.replace(/\D/g, "").slice(0, 9);
                        setForm({ ...form, customer_phone: val });
                      }}
                      placeholder="712345678"
                      inputMode="numeric"
                      maxLength={9}
                      className="h-auto flex-1 rounded-none border-0 bg-transparent px-0 py-1 text-sm font-bold tracking-wide text-black shadow-none placeholder:font-normal placeholder:text-black/30 focus-visible:ring-0"
                    />
                  </div>
                </label>

                <label className="flex flex-col gap-0.5">
                  <span className="text-[9px] font-black uppercase tracking-[0.25em] text-black/60">Location</span>
                  <Input
                    value={form.delivery_place}
                    onChange={(e) => setForm({ ...form, delivery_place: e.target.value })}
                    placeholder="Area / Neighborhood"
                    className="h-auto rounded-none border-0 border-b border-dashed border-black/40 bg-transparent px-0 py-1 text-sm font-bold tracking-wide text-black shadow-none placeholder:font-normal placeholder:normal-case placeholder:text-black/30 focus-visible:ring-0"
                  />
                </label>
              </div>

              <button
                type="submit"
                disabled={submitting || items.length === 0}
                className="mt-2 w-full cursor-pointer border border-black bg-black py-3 text-[11px] font-black uppercase tracking-[0.3em] text-white transition-all hover:bg-white hover:text-black disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:bg-black disabled:hover:text-white"
              >
                {submitting ? "Processing..." : "Confirm receipt"}
              </button>
            </div>

            <div className="absolute bottom-0 left-0 right-0 h-2 bg-repeat-x" style={{ backgroundImage: RECEIPT_BOTTOM }} />
          </form>
        </section>
      </div>
    </div>
  );
}
