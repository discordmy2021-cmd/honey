import { useMemo, useState } from "react";
import { Search, SlidersHorizontal, X, PackageSearch, ChevronDown } from "lucide-react";
import { useStore } from "../store/StoreContext";
import { ProductCard } from "../components/shop";

type Sort = "popular" | "cheap" | "expensive" | "rating" | "name";

export default function Shop() {
  const { shopCategory, setShopCategory, shopSearch, setShopSearch, products, categories, loadingStore } = useStore();
  const [sort, setSort] = useState<Sort>("popular");
  const [onlyOffer, setOnlyOffer] = useState(false);

  const list = useMemo(() => {
    let l = [...products];
    if (shopCategory !== "all") l = l.filter((p) => p.category === shopCategory);
    if (shopSearch.trim()) {
      const q = shopSearch.trim().toLowerCase();
      l = l.filter((p) => p.name.toLowerCase().includes(q) || p.desc.toLowerCase().includes(q));
    }
    if (onlyOffer) l = l.filter((p) => p.oldPrice || p.sizes?.some((s) => s.oldPrice) || p.badge);
    switch (sort) {
      case "cheap": l.sort((a, b) => a.price - b.price); break;
      case "expensive": l.sort((a, b) => b.price - a.price); break;
      case "rating": l.sort((a, b) => b.rating - a.rating); break;
      case "name": l.sort((a, b) => a.name.localeCompare(b.name, "ar")); break;
      default: l.sort((a, b) => (b.bestSeller ? 1 : 0) - (a.bestSeller ? 1 : 0) || b.reviews - a.reviews);
    }
    return l;
  }, [products, shopCategory, shopSearch, sort, onlyOffer]);

  return (
    <div className="min-h-screen">
      {/* Page hero */}
      <div className="honeycomb-bg-dark bg-[#1c1410] pb-10 pt-12">
        <div className="mx-auto max-w-7xl px-4 text-center">
          <span className="inline-flex items-center gap-2 rounded-full bg-amber-500/15 px-4 py-1.5 text-[13px] font-black text-amber-300">
            المتجر
          </span>
          <h1 className="font-display mt-3 text-3xl font-black text-white sm:text-4xl">
            تسوق منتجات صفو الصافيات
          </h1>
          <p className="mx-auto mt-2 max-w-xl text-[15px] text-stone-400">
            {loadingStore ? "جارٍ تحميل المنتجات..." : `${products.length} منتجاً من العسل الطبيعي ومنتجات النحل والعناية — اختر الحجم المناسب وأضف للسلة.`}
          </p>
          <div className="mx-auto mt-6 flex max-w-xl items-center gap-2 rounded-2xl bg-white p-2 pr-4 shadow-xl">
            <Search className="h-5 w-5 shrink-0 text-amber-600" />
            <input
              value={shopSearch}
              onChange={(e) => setShopSearch(e.target.value)}
              placeholder="ابحث عن منتج... (مثال: سدر، صابون، ماجيك)"
              className="w-full bg-transparent text-[15px] font-medium outline-none placeholder:text-stone-400"
            />
            {shopSearch && (
              <button onClick={() => setShopSearch("")} className="flex h-8 w-8 items-center justify-center rounded-full bg-stone-100 text-stone-500" aria-label="مسح">
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>
      </div>

      <div className="mx-auto max-w-7xl px-4 py-8">
        {/* Filters */}
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => setShopCategory("all")}
              className={`rounded-full px-5 py-2.5 text-sm font-black transition ${shopCategory === "all" ? "bg-[#1c1410] text-white shadow-lg" : "bg-white text-stone-600 ring-1 ring-stone-200 hover:ring-amber-300"}`}
            >
              الكل ({products.length})
            </button>
            {categories.map((c) => {
              const n = products.filter((p) => p.category === c.id).length;
              return (
                <button
                  key={c.id}
                  onClick={() => setShopCategory(c.id)}
                  className={`rounded-full px-5 py-2.5 text-sm font-black transition ${shopCategory === c.id ? "bg-amber-500 text-white shadow-lg shadow-amber-200" : "bg-white text-stone-600 ring-1 ring-stone-200 hover:ring-amber-300"}`}
                >
                  {c.name} ({n})
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setOnlyOffer((v) => !v)}
              className={`flex items-center gap-1.5 rounded-full px-4 py-2.5 text-[13px] font-black transition ${onlyOffer ? "bg-rose-500 text-white shadow" : "bg-white text-stone-600 ring-1 ring-stone-200"}`}
            >
              <SlidersHorizontal className="h-4 w-4" />
              المنتجات المميزة
            </button>
            <div className="relative">
              <select
                value={sort}
                onChange={(e) => setSort(e.target.value as Sort)}
                className="appearance-none rounded-full bg-white py-2.5 pl-10 pr-4 text-[13px] font-black text-stone-700 ring-1 ring-stone-200 outline-none focus:ring-amber-400"
              >
                <option value="popular">الأكثر شعبية</option>
                <option value="rating">الأعلى تقييماً</option>
                <option value="cheap">السعر: من الأقل</option>
                <option value="expensive">السعر: من الأعلى</option>
                <option value="name">أبجدي</option>
              </select>
              <ChevronDown className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
            </div>
          </div>
        </div>

        <p className="mt-5 text-sm font-bold text-stone-500">
          عرض {list.length} من أصل {products.length} منتجاً
        </p>

        {list.length === 0 ? (
          <div className="flex flex-col items-center gap-4 rounded-3xl border-2 border-dashed border-amber-200 bg-amber-50/40 py-20 text-center">
            <PackageSearch className="h-14 w-14 text-amber-300" />
            <p className="font-display text-xl font-black text-stone-700">لا توجد نتائج مطابقة</p>
            <p className="text-sm text-stone-500">جرب كلمة بحث مختلفة أو تصفح كل الأقسام</p>
            <button
              onClick={() => { setShopSearch(""); setShopCategory("all"); setOnlyOffer(false); }}
              className="rounded-2xl bg-[#1c1410] px-6 py-3 text-sm font-black text-white"
            >
              عرض كل المنتجات
            </button>
          </div>
        ) : (
          <div key={`${shopCategory}-${sort}-${onlyOffer}`} className="mt-4 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {list.map((p, i) => (
              <div key={p.id} className="anim-fade-up" style={{ animationDelay: `${Math.min(i, 11) * 50}ms` }}>
                <ProductCard product={p} />
              </div>
            ))}
          </div>
        )}

        {/* Info strip */}
        <div className="mt-12 grid gap-3 rounded-3xl bg-[#1c1410] p-6 text-white sm:grid-cols-3">
          {[
            "جميع الأسعار بالدينار الأردني وتشمل التغليف",
            "التوصيل برسوم ثابتة 3 دنانير لجميع محافظات الأردن",
            "الدفع عند الاستلام أو عبر CliQ",
          ].map((t) => (
            <p key={t} className="flex items-center justify-center gap-2 text-center text-[13px] font-bold text-amber-100">
              <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-amber-400" />
              {t}
            </p>
          ))}
        </div>
      </div>
    </div>
  );
}
