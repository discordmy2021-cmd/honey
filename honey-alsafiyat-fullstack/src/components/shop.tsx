import { useEffect, useMemo, useState } from "react";
import {
  Star, Heart, ShoppingBag, Plus, Minus, X, Trash2, Truck, Eye,
  Check, ShieldCheck, ChevronLeft, Leaf, Award, PackageCheck, Share2, Lock,
} from "lucide-react";
import {
  CURRENCY, type Product, priceRange, relatedProducts,
  formatAmount, formatPrice, normalizeImgUrl,
} from "../data/products";
import { useStore } from "../store/StoreContext";

export function Stars({ rating, size = 14 }: { rating: number; size?: number }) {
  return (
    <div className="flex items-center gap-0.5" dir="ltr">
      {[1, 2, 3, 4, 5].map((i) => (
        <Star
          key={i}
          style={{ width: size, height: size }}
          className={i <= Math.round(rating) ? "fill-amber-400 text-amber-400" : "fill-stone-200 text-stone-200"}
        />
      ))}
    </div>
  );
}

export function ProductCard({ product, rank }: { product: Product; rank?: number }) {
  const { addToCart, setQuickView, wishlist, toggleWish, categories } = useStore();
  const wished = wishlist.includes(product.id);
  const [sizeIdx, setSizeIdx] = useState(product.sizes ? product.sizes.length - 1 : 0);
  const safeIdx = product.sizes ? Math.min(sizeIdx, product.sizes.length - 1) : 0;
  const price = product.sizes ? product.sizes[safeIdx].price : product.price;
  const old = product.sizes ? product.sizes[safeIdx].oldPrice : product.oldPrice;

  return (
    <div className={`group relative flex h-full flex-col overflow-hidden rounded-3xl border border-amber-100/80 bg-white shadow-sm transition-all duration-300 hover:-translate-y-1.5 hover:shadow-2xl hover:shadow-amber-200/50 ${!product.inStock ? "opacity-85" : ""}`}>
      <div className="relative cursor-pointer overflow-hidden bg-amber-50" onClick={() => setQuickView(product.id)}>
        <img
          src={normalizeImgUrl(product.image)}
          alt={product.name}
          loading="lazy"
          className={`aspect-square w-full object-cover transition-transform duration-700 group-hover:scale-110 ${!product.inStock ? "grayscale-[40%]" : ""}`}
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/30 via-transparent to-transparent opacity-0 transition group-hover:opacity-100" />
        {!product.inStock ? (
          <span className="absolute right-3 top-3 rounded-full bg-rose-600 px-3 py-1 text-[11px] font-black text-white shadow-lg">
            نفدت الكمية
          </span>
        ) : product.badge ? (
          <span className={`absolute right-3 top-3 rounded-full px-3 py-1 text-[11px] font-black text-white shadow-lg ${product.badgeColor ?? "bg-amber-500"}`}>
            {product.badge}
          </span>
        ) : null}
        {rank && (
          <span className="absolute left-3 top-3 flex h-8 w-8 items-center justify-center rounded-full bg-[#1c1410]/90 text-sm font-black text-amber-400">
            {rank}
          </span>
        )}
        <button
          onClick={(e) => { e.stopPropagation(); toggleWish(product.id); }}
          className={`absolute left-3 flex h-9 w-9 items-center justify-center rounded-full shadow-md transition ${wished ? "bg-rose-500 text-white" : "bg-white/90 text-stone-500 hover:text-rose-500"} ${rank ? "top-14" : "top-3"}`}
          aria-label={wished ? "إزالة من المفضلة" : "إضافة للمفضلة"}
        >
          <Heart className={`h-4.5 w-4.5 ${wished ? "fill-current" : ""}`} />
        </button>
        <div className="absolute inset-x-3 bottom-3 flex translate-y-3 gap-2 opacity-0 transition-all duration-300 group-hover:translate-y-0 group-hover:opacity-100">
          <button
            onClick={(e) => { e.stopPropagation(); setQuickView(product.id); }}
            className="flex h-10 flex-1 items-center justify-center gap-1.5 rounded-xl bg-white/95 text-[13px] font-black text-stone-800 shadow-lg backdrop-blur transition hover:bg-white"
          >
            <Eye className="h-4 w-4" /> عرض سريع
          </button>
        </div>
      </div>

      <div className="flex flex-1 flex-col p-4">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-bold text-amber-600">
            {categories.find((c) => c.id === product.category)?.name}
          </span>
          <span className="flex items-center gap-1.5">
            <Stars rating={product.rating} size={12} />
            <span className="text-[11px] font-bold text-stone-400">({product.reviews})</span>
          </span>
        </div>
        <h3
          onClick={() => setQuickView(product.id)}
          className="font-display mt-1.5 cursor-pointer truncate text-[16px] font-black text-stone-900 transition hover:text-amber-700"
          title={product.name}
        >
          {product.name}
        </h3>

        {product.sizes && product.sizes.length > 0 ? (
          <div className="mt-2.5 flex gap-1.5">
            {product.sizes.map((s, i) => (
              <button
                key={s.label}
                onClick={() => setSizeIdx(i)}
                className={`flex-1 rounded-lg border px-1 py-1.5 text-[11px] font-black transition ${
                  i === safeIdx
                    ? "border-amber-500 bg-amber-500 text-white shadow"
                    : "border-stone-200 bg-stone-50 text-stone-500 hover:border-amber-300"
                }`}
              >
                {s.label}
              </button>
            ))}
          </div>
        ) : (
          <p className="mt-2.5 text-[12px] font-bold text-stone-400">الحجم: {product.unit}</p>
        )}

        <div className="mt-auto pt-3">
          <div className="flex items-end justify-between border-t border-dashed border-amber-100 pt-3">
            <div>
              {old && <p className="text-[12px] font-bold text-stone-400 line-through">{formatPrice(old)}</p>}
              <p className="font-display text-xl font-black text-stone-900">
                {formatAmount(price)} <span className="text-[13px] font-bold text-amber-600">{CURRENCY}</span>
              </p>
            </div>
            <button
              disabled={!product.inStock}
              onClick={() => addToCart(product.id, product.sizes?.[safeIdx].label, 1)}
              className={`flex h-11 items-center gap-1.5 rounded-2xl px-4 text-[13px] font-black shadow-lg transition ${
                product.inStock
                  ? "bg-[#1c1410] text-white hover:bg-amber-500 hover:shadow-amber-200"
                  : "cursor-not-allowed bg-stone-200 text-stone-500 shadow-none"
              }`}
            >
              <ShoppingBag className="h-4 w-4" />
              {product.inStock ? "أضف للسلة" : "غير متوفر"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export function ProductModal() {
  const { quickView, setQuickView, products, categories, settings, addToCart, wishlist, toggleWish, setCartOpen, toast } = useStore();
  const [sizeIdx, setSizeIdx] = useState(2);
  const [qty, setQty] = useState(1);

  const prod = useMemo(() => products.find((x) => x.id === quickView), [products, quickView]);
  const rel = useMemo(() => (quickView ? relatedProducts(products, quickView) : []), [products, quickView]);

  useEffect(() => {
    setSizeIdx(prod?.sizes ? prod.sizes.length - 1 : 0);
    setQty(1);
    document.body.style.overflow = quickView ? "hidden" : "";
    if (!quickView) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setQuickView(null); };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", onKey);
    };
  }, [quickView, prod?.sizes, setQuickView]);

  if (!quickView || !prod) return null;

  const wished = wishlist.includes(prod.id);
  const idx = prod.sizes && prod.sizes.length > 0 ? Math.min(sizeIdx, prod.sizes.length - 1) : 0;
  const price = prod.sizes && prod.sizes.length > 0 ? prod.sizes[idx].price : prod.price;
  const old = prod.sizes && prod.sizes.length > 0 ? prod.sizes[idx].oldPrice : prod.oldPrice;

  const shareProduct = async () => {
    const base = window.location.href.split("#")[0];
    const url = `${base}#/product/${prod.id}`;
    try {
      if (navigator.share) {
        await navigator.share({ title: `${prod.name} — صفو الصافيات`, text: prod.desc, url });
        return;
      }
      await navigator.clipboard.writeText(url);
      toast("تم نسخ رابط المنتج", "يمكنك مشاركته مباشرة");
    } catch {
      toast("انسخ الرابط من شريط العنوان أعلى المتصفح", undefined, "info");
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 p-0 backdrop-blur-sm sm:items-center sm:p-6" onClick={() => setQuickView(null)}>
      <div
        className="anim-pop relative max-h-[94vh] w-full max-w-4xl overflow-y-auto rounded-t-3xl bg-white shadow-2xl sm:rounded-3xl"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label={prod.name}
      >
        <div className="absolute left-4 top-4 z-10 flex gap-2">
          <button
            onClick={shareProduct}
            className="flex h-10 w-10 items-center justify-center rounded-full bg-black/50 text-white backdrop-blur transition hover:bg-black/70"
            aria-label="مشاركة رابط المنتج"
          >
            <Share2 className="h-4.5 w-4.5" />
          </button>
          <button
            onClick={() => setQuickView(null)}
            className="flex h-10 w-10 items-center justify-center rounded-full bg-black/50 text-white backdrop-blur transition hover:bg-black/70"
            aria-label="إغلاق"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="grid md:grid-cols-2">
          <div className="relative bg-amber-50">
            <img src={normalizeImgUrl(prod.image)} alt={prod.name} className="h-72 w-full object-cover sm:h-96 md:h-full md:min-h-[480px]" />
            {!prod.inStock ? (
              <span className="absolute right-4 top-4 rounded-full bg-rose-600 px-4 py-1.5 text-xs font-black text-white shadow-lg">
                نفدت الكمية
              </span>
            ) : prod.badge ? (
              <span className={`absolute right-4 top-4 rounded-full px-4 py-1.5 text-xs font-black text-white shadow-lg ${prod.badgeColor ?? "bg-amber-500"}`}>
                {prod.badge}
              </span>
            ) : null}
          </div>

          <div className="flex flex-col p-6 sm:p-8">
            <span className="text-[12px] font-black text-amber-600">
              {categories.find((c) => c.id === prod.category)?.name}
            </span>
            <h2 className="font-display mt-1 text-2xl font-black leading-snug text-stone-900 sm:text-3xl">{prod.name}</h2>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <Stars rating={prod.rating} size={16} />
              <span className="text-[13px] font-bold text-stone-500">{prod.rating} • {prod.reviews} تقييم</span>
              {prod.inStock ? (
                <span className="flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-black text-emerald-600">
                  <PackageCheck className="h-3.5 w-3.5" /> متوفر
                </span>
              ) : (
                <span className="rounded-full bg-rose-50 px-2.5 py-1 text-[11px] font-black text-rose-600">
                  غير متوفر حالياً
                </span>
              )}
            </div>

            <p className="mt-4 leading-7 text-stone-600">{prod.desc}</p>

            {prod.benefits.length > 0 && (
              <div className="mt-4 grid grid-cols-2 gap-2">
                {prod.benefits.map((b) => (
                  <div key={b} className="flex items-center gap-2 rounded-xl bg-amber-50 px-3 py-2 text-[12px] font-bold text-stone-700">
                    <Check className="h-4 w-4 shrink-0 text-emerald-500" />
                    {b}
                  </div>
                ))}
              </div>
            )}

            {prod.sizes && prod.sizes.length > 0 ? (
              <div className="mt-5">
                <p className="mb-2 text-sm font-black text-stone-800">اختر الحجم:</p>
                <div className="grid grid-cols-3 gap-2">
                  {prod.sizes.map((s, i) => (
                    <button
                      key={s.label}
                      onClick={() => setSizeIdx(i)}
                      className={`rounded-2xl border-2 px-2 py-3 text-center transition ${
                        i === idx ? "border-amber-500 bg-amber-50 shadow-md shadow-amber-100" : "border-stone-100 hover:border-amber-200"
                      }`}
                    >
                      <p className={`text-[13px] font-black ${i === idx ? "text-amber-700" : "text-stone-600"}`}>{s.label}</p>
                      <p className={`font-display text-lg font-black ${i === idx ? "text-stone-900" : "text-stone-500"}`}>{formatPrice(s.price)}</p>
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <p className="mt-4 text-sm font-bold text-stone-500">الحجم: {prod.unit}</p>
            )}

            <div className="mt-5 flex items-center justify-between rounded-2xl bg-stone-50 p-4">
              <div className="flex items-center gap-3">
                <button onClick={() => setQty((q) => Math.max(1, q - 1))} className="flex h-9 w-9 items-center justify-center rounded-full bg-white text-stone-700 shadow transition hover:bg-amber-500 hover:text-white" aria-label="إنقاص">
                  <Minus className="h-4 w-4" />
                </button>
                <span className="font-display w-8 text-center text-xl font-black">{qty}</span>
                <button onClick={() => setQty((q) => Math.min(20, q + 1))} className="flex h-9 w-9 items-center justify-center rounded-full bg-white text-stone-700 shadow transition hover:bg-amber-500 hover:text-white" aria-label="زيادة">
                  <Plus className="h-4 w-4" />
                </button>
              </div>
              <div className="text-left">
                {old && <p className="text-sm font-bold text-stone-400 line-through">{formatPrice(old * qty)}</p>}
                <p className="font-display text-2xl font-black text-stone-900">
                  {formatAmount(price * qty)} <span className="text-sm text-amber-600">{CURRENCY}</span>
                </p>
              </div>
            </div>

            <div className="mt-4 flex gap-2">
              <button
                disabled={!prod.inStock}
                onClick={() => { addToCart(prod.id, prod.sizes?.[idx].label, qty); setQuickView(null); setCartOpen(true); }}
                className={`flex h-13 flex-1 items-center justify-center gap-2 rounded-2xl py-3.5 text-[15px] font-black shadow-xl transition ${
                  prod.inStock ? "bg-[#1c1410] text-white hover:bg-amber-500" : "cursor-not-allowed bg-stone-200 text-stone-500 shadow-none"
                }`}
              >
                <ShoppingBag className="h-5 w-5" />
                {prod.inStock ? "أضف إلى السلة" : "غير متوفر حالياً"}
              </button>
              <button
                onClick={() => toggleWish(prod.id)}
                className={`flex h-13 w-14 items-center justify-center rounded-2xl border-2 transition ${wished ? "border-rose-500 bg-rose-50 text-rose-500" : "border-stone-200 text-stone-400 hover:border-rose-300 hover:text-rose-500"}`}
                aria-label="المفضلة"
              >
                <Heart className={`h-5 w-5 ${wished ? "fill-current" : ""}`} />
              </button>
            </div>

            <div className="mt-4 flex items-center justify-center gap-4 text-[12px] font-bold text-stone-500">
              <span className="flex items-center gap-1"><Truck className="h-4 w-4 text-amber-600" /> توصيل {formatPrice(settings.shippingFee)} لكل الأردن</span>
              <span className="flex items-center gap-1"><ShieldCheck className="h-4 w-4 text-emerald-600" /> عند الاستلام أو CliQ</span>
            </div>

            {rel.length > 0 && (
              <div className="mt-6 border-t border-dashed border-amber-200 pt-4">
                <p className="mb-3 text-sm font-black text-stone-800">قد يعجبك أيضاً:</p>
                <div className="grid grid-cols-4 gap-2">
                  {rel.map((r) => (
                    <button key={r.id} onClick={() => setQuickView(r.id)} className="group/r overflow-hidden rounded-xl border border-amber-100 bg-white text-right">
                      <img src={normalizeImgUrl(r.image)} alt={r.name} className="aspect-square w-full object-cover transition group-hover/r:scale-105" />
                      <p className="truncate p-1.5 text-[11px] font-black text-stone-700">{r.name}</p>
                      <p className="px-1.5 pb-1.5 text-[11px] font-bold text-amber-600">{priceRange(r)}</p>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export function CartDrawer() {
  const { cartOpen, setCartOpen, cart, updateQty, removeItem, subtotal, shipping, total, go, settings, user, setPostLoginPage } = useStore();

  useEffect(() => {
    document.body.style.overflow = cartOpen ? "hidden" : "";
    if (!cartOpen) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setCartOpen(false); };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", onKey);
    };
  }, [cartOpen, setCartOpen]);

  if (!cartOpen) return null;

  const proceedCheckout = () => {
    setCartOpen(false);
    if (!user || !user.emailVerified) {
      setPostLoginPage("checkout");
      go("login");
      return;
    }
    go("checkout");
  };

  return (
    <div className="fixed inset-0 z-50" role="dialog" aria-modal="true" aria-label="سلة التسوق">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => setCartOpen(false)} />
      <aside className="absolute left-0 top-0 flex h-full w-full max-w-md flex-col bg-white shadow-2xl">
        <div className="flex items-center justify-between bg-[#1c1410] px-5 py-4 text-white">
          <h3 className="font-display flex items-center gap-2 text-lg font-black">
            <ShoppingBag className="h-5 w-5 text-amber-400" />
            سلة التسوق
            <span className="rounded-full bg-amber-500 px-2.5 py-0.5 text-xs font-black">{cart.reduce((s, x) => s + x.qty, 0)}</span>
          </h3>
          <button onClick={() => setCartOpen(false)} className="flex h-9 w-9 items-center justify-center rounded-full bg-white/10 transition hover:bg-white/20" aria-label="إغلاق">
            <X className="h-5 w-5" />
          </button>
        </div>

        {cart.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-4 p-8 text-center">
            <div className="flex h-24 w-24 items-center justify-center rounded-full bg-amber-50">
              <ShoppingBag className="h-10 w-10 text-amber-300" />
            </div>
            <p className="font-display text-xl font-black text-stone-800">سلتك فارغة</p>
            <p className="text-sm text-stone-500">اكتشف تشكيلتنا من العسل الطبيعي ومنتجات النحل</p>
            <button onClick={() => { setCartOpen(false); go("shop"); }} className="mt-2 flex items-center gap-2 rounded-2xl bg-amber-500 px-6 py-3 text-sm font-black text-white shadow-lg transition hover:bg-amber-600">
              تسوق الآن <ChevronLeft className="h-4 w-4" />
            </button>
          </div>
        ) : (
          <>
            <div className="border-b border-amber-100 bg-amber-50/70 px-5 py-3">
              <p className="flex items-center gap-2 text-[13px] font-bold text-stone-700">
                <Truck className="h-4 w-4 shrink-0 text-amber-600" />
                توصيل لجميع محافظات الأردن برسوم ثابتة <span className="font-black text-amber-700">{formatPrice(settings.shippingFee)}</span>
              </p>
            </div>

            <div className="flex-1 space-y-3 overflow-y-auto p-4">
              {cart.map((c) => {
                const p = c.product;
                return (
                  <div key={c.productId + (c.sizeLabel ?? "")} className="anim-pop flex gap-3 rounded-2xl border border-amber-100 bg-white p-3 shadow-sm">
                    <img src={normalizeImgUrl(p.image)} alt={p.name} className="h-20 w-20 shrink-0 rounded-xl object-cover" />
                    <div className="flex flex-1 flex-col">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="text-[14px] font-black leading-snug text-stone-800">{p.name}</p>
                          {(c.sizeLabel || p.unit) && (
                            <p className="mt-0.5 text-[11px] font-bold text-amber-600">{c.sizeLabel ?? p.unit}</p>
                          )}
                        </div>
                        <button onClick={() => removeItem(c.productId, c.sizeLabel)} className="text-stone-300 transition hover:text-rose-500" aria-label="حذف">
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                      <div className="mt-auto flex items-center justify-between pt-2">
                        <div className="flex items-center gap-2 rounded-full bg-stone-50 px-1.5 py-1">
                          <button onClick={() => updateQty(c.productId, c.sizeLabel, c.qty - 1)} className="flex h-6 w-6 items-center justify-center rounded-full bg-white text-stone-600 shadow-sm transition hover:bg-amber-500 hover:text-white" aria-label="إنقاص">
                            <Minus className="h-3.5 w-3.5" />
                          </button>
                          <span className="w-5 text-center text-sm font-black">{c.qty}</span>
                          <button onClick={() => updateQty(c.productId, c.sizeLabel, c.qty + 1)} className="flex h-6 w-6 items-center justify-center rounded-full bg-white text-stone-600 shadow-sm transition hover:bg-amber-500 hover:text-white" aria-label="زيادة">
                            <Plus className="h-3.5 w-3.5" />
                          </button>
                        </div>
                        <p className="font-display text-[15px] font-black text-stone-900">
                          {formatAmount(c.price * c.qty)} <span className="text-[11px] text-amber-600">{CURRENCY}</span>
                        </p>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="space-y-2 border-t border-amber-100 bg-amber-50/40 p-5">
              <div className="flex justify-between text-sm font-bold text-stone-600">
                <span>المجموع الفرعي</span><span>{formatPrice(subtotal)}</span>
              </div>
              <div className="flex justify-between text-sm font-bold text-stone-600">
                <span className="flex items-center gap-1.5"><Truck className="h-4 w-4 text-amber-600" /> التوصيل</span>
                <span>{formatPrice(shipping)}</span>
              </div>
              <div className="flex justify-between border-t border-dashed border-amber-200 pt-2">
                <span className="font-display text-lg font-black text-stone-900">الإجمالي</span>
                <span className="font-display text-xl font-black text-amber-600">{formatPrice(total)}</span>
              </div>
              <button
                onClick={proceedCheckout}
                className="mt-2 flex w-full items-center justify-center gap-2 rounded-2xl bg-[#1c1410] py-4 text-[15px] font-black text-white shadow-xl transition hover:bg-amber-500"
              >
                {!user && <Lock className="h-4 w-4 text-amber-400" />}
                {user ? "إتمام الطلب" : "سجّل الدخول لإتمام الطلب"}
                <ChevronLeft className="h-5 w-5" />
              </button>
              <p className="flex items-center justify-center gap-3 pt-1 text-[11px] font-bold text-stone-400">
                <span className="flex items-center gap-1"><Leaf className="h-3.5 w-3.5" /> طبيعي 100%</span>
                <span className="flex items-center gap-1"><Award className="h-3.5 w-3.5" /> تحديثات بالإيميل</span>
                <span className="flex items-center gap-1"><ShieldCheck className="h-3.5 w-3.5" /> دفع آمن</span>
              </p>
            </div>
          </>
        )}
      </aside>
    </div>
  );
}
