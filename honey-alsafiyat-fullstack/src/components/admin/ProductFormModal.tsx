import { useEffect, useState } from "react";
import { X, Upload, Image as ImageIcon, Plus, Trash2, Check } from "lucide-react";
import {
  BADGE_COLORS, normalizeImgUrl,
  type Category, type CategoryId, type Product, type SizeOption,
} from "../../data/products";
import { api } from "../../lib/api";

const inputCls =
  "w-full rounded-xl border-2 border-stone-100 bg-stone-50/70 px-3.5 py-2.5 text-sm font-medium outline-none transition focus:border-amber-400 focus:bg-white";

export function ProductFormModal({
  product,
  categories,
  onClose,
  onSaved,
  toast,
}: {
  product: Product | null;
  categories: Category[];
  onClose: () => void;
  onSaved: () => void;
  toast: (t: string, d?: string, tone?: "success" | "error" | "info") => void;
}) {
  const isEdit = Boolean(product);
  const [name, setName] = useState(product?.name || "");
  const [category, setCategory] = useState<CategoryId>(product?.category || "honey");
  const [image, setImage] = useState(product?.image || "/images/437A0431-professional.jpg");
  const [desc, setDesc] = useState(product?.desc || "");
  const [benefitsText, setBenefitsText] = useState((product?.benefits || []).join("\n"));
  const [badge, setBadge] = useState(product?.badge || "");
  const [badgeColor, setBadgeColor] = useState(product?.badgeColor || "bg-amber-500");
  const [hasSizes, setHasSizes] = useState(Boolean(product?.sizes && product.sizes.length > 0));
  const [sizes, setSizes] = useState<SizeOption[]>(
    product?.sizes && product.sizes.length > 0
      ? product.sizes
      : [
          { label: "250 غرام", grams: 250, price: 6.5 },
          { label: "500 غرام", grams: 500, price: 12.5 },
          { label: "1 كيلو", grams: 1000, price: 25 },
        ]
  );
  const [price, setPrice] = useState(product ? String(product.price) : "10");
  const [oldPrice, setOldPrice] = useState(product?.oldPrice ? String(product.oldPrice) : "");
  const [unit, setUnit] = useState(product?.unit || "قطعة");
  const [inStock, setInStock] = useState(product ? product.inStock : true);
  const [active, setActive] = useState(product ? product.active : true);
  const [featured, setFeatured] = useState(Boolean(product?.featured));
  const [bestSeller, setBestSeller] = useState(Boolean(product?.bestSeller));

  const [gallery, setGallery] = useState<string[]>([]);
  const [showGallery, setShowGallery] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    api<{ images: string[] }>("/api/admin/gallery")
      .then((r) => setGallery(r.images || []))
      .catch(() => {});
  }, []);

  const uploadFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append("image", file);
      const res = await api<{ url: string }>("/api/admin/upload", { body: fd, isForm: true });
      setImage(res.url);
      setGallery((g) => [res.url, ...g.filter((x) => x !== res.url)]);
      toast("تم رفع الصورة بنجاح");
    } catch (err) {
      toast("تعذّر رفع الصورة", err instanceof Error ? err.message : undefined, "error");
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  };

  const updateSize = (idx: number, patch: Partial<SizeOption>) => {
    setSizes((prev) => prev.map((s, i) => (i === idx ? { ...s, ...patch } : s)));
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        name,
        category,
        image,
        desc,
        benefits: benefitsText.split("\n").map((x) => x.trim()).filter(Boolean),
        badge: badge.trim() || null,
        badgeColor,
        hasSizes,
        sizes: hasSizes
          ? sizes.map((s) => ({
              label: s.label,
              grams: Number(s.grams) || 0,
              price: Number(s.price),
              oldPrice: s.oldPrice ? Number(s.oldPrice) : undefined,
            }))
          : undefined,
        price: hasSizes ? undefined : Number(price),
        oldPrice: !hasSizes && oldPrice ? Number(oldPrice) : null,
        unit: hasSizes ? null : unit,
        inStock,
        active,
        featured,
        bestSeller,
      };
      const res = await api<{ message: string }>(
        isEdit && product ? `/api/admin/products/${encodeURIComponent(product.id)}` : "/api/admin/products",
        { method: isEdit ? "PUT" : "POST", body: payload }
      );
      toast(res.message);
      onSaved();
    } catch (err) {
      toast("تعذّر حفظ المنتج", err instanceof Error ? err.message : undefined, "error");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-3 backdrop-blur-sm sm:p-5">
      <div className="anim-pop flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-[2rem] bg-white shadow-2xl">
        <div className="flex items-center justify-between bg-[#1c1410] px-6 py-4 text-white">
          <h3 className="font-display text-xl font-black">{isEdit ? "تعديل المنتج" : "إضافة منتج جديد"}</h3>
          <button onClick={onClose} className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/10 hover:bg-white/20" aria-label="إغلاق">
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={submit} className="flex-1 space-y-5 overflow-y-auto p-6">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-black text-stone-600">اسم المنتج *</label>
              <input required value={name} onChange={(e) => setName(e.target.value)} placeholder="مثال: عسل سدر ملكي" className={inputCls} />
            </div>
            <div>
              <label className="mb-1 block text-xs font-black text-stone-600">القسم *</label>
              <select value={category} onChange={(e) => setCategory(e.target.value as CategoryId)} className={inputCls}>
                {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </div>
          </div>

          {/* Image picker */}
          <div className="rounded-2xl bg-amber-50/50 p-4 ring-1 ring-amber-100">
            <label className="mb-2 block text-xs font-black text-stone-700">صورة المنتج</label>
            <div className="flex flex-wrap items-center gap-4">
              <img
                src={normalizeImgUrl(image)}
                alt="معاينة"
                className="h-24 w-24 rounded-2xl bg-white object-cover shadow ring-2 ring-amber-200"
              />
              <div className="min-w-[200px] flex-1 space-y-2">
                <div className="flex flex-wrap gap-2">
                  <label className="flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#1c1410] px-4 py-2 text-xs font-black text-white transition hover:bg-amber-500">
                    <Upload className="h-4 w-4" /> {uploading ? "جارٍ الرفع..." : "رفع صورة جديدة"}
                    <input type="file" accept="image/jpeg,image/png,image/webp" onChange={uploadFile} className="hidden" disabled={uploading} />
                  </label>
                  <button
                    type="button"
                    onClick={() => setShowGallery((v) => !v)}
                    className="flex items-center gap-1.5 rounded-xl bg-white px-4 py-2 text-xs font-black text-stone-700 ring-1 ring-stone-200 hover:bg-stone-50"
                  >
                    <ImageIcon className="h-4 w-4 text-amber-600" /> {showGallery ? "إخفاء المعرض" : `اختيار من المعرض (${gallery.length})`}
                  </button>
                </div>
                <input
                  dir="ltr"
                  value={image}
                  onChange={(e) => setImage(e.target.value)}
                  placeholder="/images/... أو https://..."
                  className={`${inputCls} text-left text-xs`}
                />
              </div>
            </div>
            {showGallery && (
              <div className="mt-3 grid max-h-48 grid-cols-5 gap-2 overflow-y-auto rounded-xl bg-white p-2 ring-1 ring-amber-100 sm:grid-cols-7">
                {gallery.map((url) => (
                  <button
                    key={url}
                    type="button"
                    onClick={() => { setImage(url); setShowGallery(false); }}
                    className={`relative aspect-square overflow-hidden rounded-lg ring-2 transition ${image === url ? "ring-amber-500" : "ring-transparent hover:ring-amber-300"}`}
                  >
                    <img src={url} alt="" className="h-full w-full object-cover" />
                    {image === url && (
                      <span className="absolute inset-0 flex items-center justify-center bg-amber-500/40 text-white">
                        <Check className="h-5 w-5" />
                      </span>
                    )}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Pricing */}
          <div className="rounded-2xl border border-stone-100 p-4">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <label className="text-xs font-black text-stone-700">التسعير والأحجام</label>
              <div className="flex rounded-xl bg-stone-100 p-1 text-xs font-black">
                <button
                  type="button"
                  onClick={() => setHasSizes(true)}
                  className={`rounded-lg px-3 py-1.5 ${hasSizes ? "bg-white text-stone-900 shadow-sm" : "text-stone-500"}`}
                >
                  أحجام متعددة
                </button>
                <button
                  type="button"
                  onClick={() => setHasSizes(false)}
                  className={`rounded-lg px-3 py-1.5 ${!hasSizes ? "bg-white text-stone-900 shadow-sm" : "text-stone-500"}`}
                >
                  حجم / سعر واحد
                </button>
              </div>
            </div>

            {hasSizes ? (
              <div className="space-y-2">
                {sizes.map((s, i) => (
                  <div key={i} className="grid grid-cols-12 items-center gap-2">
                    <input
                      required
                      value={s.label}
                      onChange={(e) => updateSize(i, { label: e.target.value })}
                      placeholder="الحجم (مثال: 500 غرام)"
                      className={`${inputCls} col-span-4`}
                    />
                    <input
                      type="number"
                      min="0"
                      value={s.grams || ""}
                      onChange={(e) => updateSize(i, { grams: Number(e.target.value) })}
                      placeholder="غرام/مل"
                      className={`${inputCls} col-span-2`}
                    />
                    <input
                      required
                      type="number"
                      step="0.01"
                      min="0.01"
                      value={s.price}
                      onChange={(e) => updateSize(i, { price: Number(e.target.value) })}
                      placeholder="السعر"
                      className={`${inputCls} col-span-2`}
                    />
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      value={s.oldPrice ?? ""}
                      onChange={(e) => updateSize(i, { oldPrice: e.target.value ? Number(e.target.value) : undefined })}
                      placeholder="قبل الخصم"
                      className={`${inputCls} col-span-3`}
                    />
                    <button
                      type="button"
                      disabled={sizes.length <= 1}
                      onClick={() => setSizes((prev) => prev.filter((_, idx) => idx !== i))}
                      className="col-span-1 flex h-10 items-center justify-center rounded-xl text-rose-500 hover:bg-rose-50 disabled:opacity-30"
                      aria-label="حذف الحجم"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))}
                <button
                  type="button"
                  onClick={() => setSizes((prev) => [...prev, { label: "", grams: 0, price: 0 }])}
                  className="mt-1 flex items-center gap-1 rounded-xl bg-amber-50 px-3 py-2 text-xs font-black text-amber-800 hover:bg-amber-100"
                >
                  <Plus className="h-4 w-4" /> إضافة حجم آخر
                </button>
              </div>
            ) : (
              <div className="grid gap-3 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-[11px] font-bold text-stone-500">السعر (د.أ) *</label>
                  <input required type="number" step="0.01" min="0.01" value={price} onChange={(e) => setPrice(e.target.value)} className={inputCls} />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-bold text-stone-500">السعر قبل الخصم (اختياري)</label>
                  <input type="number" step="0.01" min="0" value={oldPrice} onChange={(e) => setOldPrice(e.target.value)} className={inputCls} />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-bold text-stone-500">الوحدة / الحجم</label>
                  <input value={unit} onChange={(e) => setUnit(e.target.value)} placeholder="قطعة / 50 مل / 250 مل" className={inputCls} />
                </div>
              </div>
            )}
          </div>

          <div>
            <label className="mb-1 block text-xs font-black text-stone-600">وصف المنتج</label>
            <textarea rows={2} value={desc} onChange={(e) => setDesc(e.target.value)} className={`${inputCls} resize-none`} />
          </div>

          <div>
            <label className="mb-1 block text-xs font-black text-stone-600">الفوائد والمميزات (كل سطر ميزة)</label>
            <textarea rows={3} value={benefitsText} onChange={(e) => setBenefitsText(e.target.value)} placeholder={"طبيعي 100%\nمذاق غني وأصيل"} className={`${inputCls} resize-none`} />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-black text-stone-600">شارة تسويقية (اختياري)</label>
              <input value={badge} onChange={(e) => setBadge(e.target.value)} placeholder="مثال: الأكثر طلباً / جديد / عرض" className={inputCls} />
            </div>
            <div>
              <label className="mb-1 block text-xs font-black text-stone-600">لون الشارة</label>
              <div className="flex flex-wrap gap-2 pt-1.5">
                {BADGE_COLORS.map((c) => (
                  <button
                    key={c.value}
                    type="button"
                    onClick={() => setBadgeColor(c.value)}
                    title={c.label}
                    className={`h-7 w-7 rounded-full ${c.value} transition ${badgeColor === c.value ? "scale-110 ring-2 ring-stone-900 ring-offset-2" : "opacity-75 hover:opacity-100"}`}
                  />
                ))}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {[
              { label: "متوفر بالمخزون", val: inStock, set: setInStock },
              { label: "ظاهر بالمتجر", val: active, set: setActive },
              { label: "منتج مميز", val: featured, set: setFeatured },
              { label: "الأكثر مبيعاً", val: bestSeller, set: setBestSeller },
            ].map((t) => (
              <label key={t.label} className="flex cursor-pointer items-center gap-2 rounded-xl bg-stone-50 px-3 py-2.5 text-xs font-black text-stone-700 ring-1 ring-stone-100">
                <input type="checkbox" checked={t.val} onChange={(e) => t.set(e.target.checked)} className="h-4 w-4 accent-amber-500" />
                {t.label}
              </label>
            ))}
          </div>

          <div className="flex justify-end gap-2 border-t border-stone-100 pt-4">
            <button type="button" onClick={onClose} className="rounded-xl px-5 py-2.5 text-sm font-black text-stone-600 hover:bg-stone-100">
              إلغاء
            </button>
            <button disabled={saving} type="submit" className="rounded-xl bg-[#1c1410] px-7 py-2.5 text-sm font-black text-white shadow-lg transition hover:bg-amber-500 disabled:opacity-60">
              {saving ? "جارٍ الحفظ..." : isEdit ? "حفظ التعديلات" : "إضافة المنتج"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
