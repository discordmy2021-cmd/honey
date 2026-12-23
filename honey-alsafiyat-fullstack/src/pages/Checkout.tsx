import { useEffect, useMemo, useState } from "react";
import {
  ShoppingBag, Truck, Banknote, CreditCard, Check, ChevronLeft,
  User, FileText, ShieldCheck, Copy, Heart, ChevronDown,
  PartyPopper, Mail, Lock, Package,
} from "lucide-react";
import {
  GOVERNORATES, formatPrice, normalizeImgUrl, type Order, type Product,
} from "../data/products";
import { api, ApiError } from "../lib/api";
import { useStore } from "../store/StoreContext";
import { ProductCard, Stars } from "../components/shop";

const inputCls =
  "w-full rounded-2xl border-2 border-stone-100 bg-stone-50/50 px-4 py-3 text-[15px] font-medium outline-none transition focus:border-amber-400 focus:bg-white";

function normalizePhone(raw: string): string {
  const ascii = raw.replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660));
  const cleaned = ascii.replace(/[\s()-]/g, "");
  if (cleaned.startsWith("+962")) return "0" + cleaned.slice(4);
  if (cleaned.startsWith("00962")) return "0" + cleaned.slice(5);
  return cleaned;
}

export function CheckoutPage() {
  const {
    cart, subtotal, shipping, total, clearCart, setLastOrder,
    go, toast, user, authReady, setPostLoginPage, settings, setUser, emailLive,
  } = useStore();

  const [form, setForm] = useState({
    name: user?.name || "",
    phone: user?.phone || "",
    gov: user?.governorate || "عمّان",
    address: user?.address || "",
    notes: "",
    cliqReference: "",
  });
  const [payment, setPayment] = useState<"cod" | "cliq">("cod");
  const [saveAddress, setSaveAddress] = useState(true);
  const [errors, setErrors] = useState<string[]>([]);
  const [serverError, setServerError] = useState("");
  const [busy, setBusy] = useState(false);
  const [copiedCliq, setCopiedCliq] = useState(false);

  useEffect(() => {
    if (user) {
      setForm((f) => ({
        ...f,
        name: f.name || user.name || "",
        phone: f.phone || user.phone || "",
        gov: user.governorate || f.gov || "عمّان",
        address: f.address || user.address || "",
      }));
    }
  }, [user]);

  const valid = useMemo(() => {
    const e: string[] = [];
    if (form.name.trim().length < 2) e.push("name");
    if (!/^07[789]\d{7}$/.test(normalizePhone(form.phone))) e.push("phone");
    if (form.address.trim().length < 5) e.push("address");
    return e;
  }, [form]);

  if (!authReady) {
    return <div className="py-24 text-center text-sm font-bold text-stone-500">جارٍ التحقق من الجلسة...</div>;
  }

  if (!user || !user.emailVerified) {
    return (
      <div className="mx-auto max-w-lg px-4 py-20 text-center">
        <div className="rounded-[2rem] bg-white p-10 shadow-xl ring-1 ring-amber-100">
          <span className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-amber-100 text-amber-600">
            <Lock className="h-9 w-9" />
          </span>
          <h1 className="font-display mt-5 text-2xl font-black text-stone-900">يلزم تسجيل الدخول لإتمام الطلب</h1>
          <p className="mt-2 text-sm leading-7 text-stone-500">
            أنشئ حساباً بسهولة وأكّد بريدك الإلكتروني بالكود المؤقت لتصلنا طلباتك مباشرة ونرسل لك كل التحديثات على إيميلك.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <button
              onClick={() => { setPostLoginPage("checkout"); go("login"); }}
              className="rounded-2xl bg-[#1c1410] px-7 py-3.5 text-sm font-black text-white shadow-lg transition hover:bg-amber-500"
            >
              تسجيل الدخول
            </button>
            <button
              onClick={() => { setPostLoginPage("checkout"); go("register"); }}
              className="rounded-2xl border-2 border-amber-300 bg-amber-50 px-7 py-3.5 text-sm font-black text-amber-900 transition hover:bg-amber-100"
            >
              إنشاء حساب جديد
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (cart.length === 0) {
    return (
      <div className="mx-auto max-w-xl px-4 py-20 text-center">
        <div className="mx-auto flex h-24 w-24 items-center justify-center rounded-full bg-amber-50">
          <ShoppingBag className="h-10 w-10 text-amber-300" />
        </div>
        <h1 className="font-display mt-5 text-2xl font-black text-stone-900">سلتك فارغة</h1>
        <p className="mt-2 text-stone-500">أضف منتجات أولاً لتتمكن من إتمام الطلب</p>
        <button onClick={() => go("shop")} className="mt-6 rounded-2xl bg-[#1c1410] px-8 py-3.5 text-sm font-black text-white transition hover:bg-amber-500">
          العودة للمتجر
        </button>
      </div>
    );
  }

  const copyCliq = async () => {
    try {
      await navigator.clipboard.writeText(settings.cliqNumber);
      setCopiedCliq(true);
      toast("تم نسخ رقم CliQ", settings.cliqNumber);
      setTimeout(() => setCopiedCliq(false), 2000);
    } catch {
      toast("رقم CliQ: " + settings.cliqNumber, undefined, "info");
    }
  };

  const submit = async () => {
    setServerError("");
    if (valid.length > 0) {
      setErrors(valid);
      toast("يرجى تصحيح الحقول المطلوبة", "الاسم، رقم هاتف أردني صحيح (07XXXXXXXX)، والعنوان", "error");
      return;
    }
    setBusy(true);
    try {
      const res = await api<{ order: Order; message: string }>("/api/orders", {
        body: {
          items: cart.map((c) => ({ productId: c.productId, sizeLabel: c.sizeLabel, qty: c.qty })),
          name: form.name.trim(),
          phone: normalizePhone(form.phone),
          governorate: form.gov,
          address: form.address.trim(),
          notes: form.notes.trim(),
          paymentMethod: payment,
          cliqReference: payment === "cliq" ? form.cliqReference.trim() : "",
          saveAddress,
        },
      });
      if (saveAddress && user) {
        setUser({ ...user, phone: normalizePhone(form.phone), governorate: form.gov, address: form.address.trim() });
      }
      setLastOrder(res.order);
      clearCart();
      toast("تم إرسال طلبك بنجاح!", `رقم الطلب: ${res.order.id}`);
      go("success");
    } catch (err) {
      if (err instanceof ApiError && err.data?.requiresVerification) {
        setPostLoginPage("checkout");
        go("login");
        return;
      }
      const msg = err instanceof Error ? err.message : "تعذّر إرسال الطلب حالياً";
      setServerError(msg);
      toast("تعذّر إرسال الطلب", msg, "error");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-amber-50/40">
      <div className="honeycomb-bg-dark bg-[#1c1410] pb-8 pt-10">
        <div className="mx-auto max-w-7xl px-4 text-center">
          <h1 className="font-display text-3xl font-black text-white">إتمام الطلب</h1>
          <p className="mt-1 text-sm text-stone-400">
            يُرسل طلبك مباشرة إلى إدارة المتجر وتصلك جميع التحديثات على بريدك الإلكتروني
          </p>
        </div>
      </div>

      <div className="mx-auto grid max-w-7xl gap-6 px-4 py-8 lg:grid-cols-5">
        <div className="space-y-5 lg:col-span-3">
          {serverError && (
            <div className="rounded-2xl bg-rose-50 px-5 py-3.5 text-sm font-bold text-rose-700 ring-1 ring-rose-200">
              {serverError}
            </div>
          )}

          <div className="rounded-3xl bg-white p-6 shadow-sm ring-1 ring-amber-100">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display flex items-center gap-2 text-lg font-black text-stone-900">
                <User className="h-5 w-5 text-amber-500" /> بيانات التوصيل
              </h2>
              <span className="flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-black text-emerald-700">
                <Mail className="h-3.5 w-3.5" /> <span dir="ltr">{user.email}</span> ✓
              </span>
            </div>

            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-[13px] font-black text-stone-700">الاسم الكامل *</label>
                <input
                  value={form.name}
                  onChange={(e) => { setForm({ ...form, name: e.target.value }); setErrors((er) => er.filter((x) => x !== "name")); }}
                  placeholder="مثال: أحمد محمد"
                  autoComplete="name"
                  className={`${inputCls} ${errors.includes("name") ? "border-rose-300" : ""}`}
                />
                {errors.includes("name") && <p className="mt-1 text-[12px] font-bold text-rose-500">يرجى إدخال الاسم الكامل</p>}
              </div>
              <div>
                <label className="mb-1.5 block text-[13px] font-black text-stone-700">رقم الهاتف *</label>
                <input
                  value={form.phone}
                  onChange={(e) => { setForm({ ...form, phone: e.target.value }); setErrors((er) => er.filter((x) => x !== "phone")); }}
                  placeholder="07XXXXXXXX"
                  type="tel"
                  autoComplete="tel"
                  dir="ltr"
                  className={`${inputCls} text-left ${errors.includes("phone") ? "border-rose-300" : ""}`}
                />
                {errors.includes("phone") && <p className="mt-1 text-[12px] font-bold text-rose-500">أدخل رقماً أردنياً صحيحاً (مثال: 0791234567)</p>}
              </div>
              <div>
                <label className="mb-1.5 block text-[13px] font-black text-stone-700">المحافظة *</label>
                <div className="relative">
                  <select value={form.gov} onChange={(e) => setForm({ ...form, gov: e.target.value })} className={`${inputCls} appearance-none pl-10`}>
                    {GOVERNORATES.map((g) => <option key={g} value={g}>{g}</option>)}
                  </select>
                  <ChevronDown className="pointer-events-none absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-stone-400" />
                </div>
              </div>
              <div>
                <label className="mb-1.5 block text-[13px] font-black text-stone-700">العنوان التفصيلي *</label>
                <input
                  value={form.address}
                  onChange={(e) => { setForm({ ...form, address: e.target.value }); setErrors((er) => er.filter((x) => x !== "address")); }}
                  placeholder="المنطقة، الشارع، أقرب معلم..."
                  autoComplete="street-address"
                  className={`${inputCls} ${errors.includes("address") ? "border-rose-300" : ""}`}
                />
                {errors.includes("address") && <p className="mt-1 text-[12px] font-bold text-rose-500">يرجى كتابة عنوان واضح للتوصيل</p>}
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1.5 block text-[13px] font-black text-stone-700">ملاحظات (اختياري)</label>
                <textarea
                  value={form.notes}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })}
                  rows={2}
                  placeholder="أي تفاصيل إضافية عن الطلب أو وقت التوصيل..."
                  className={`${inputCls} resize-none`}
                />
              </div>
              <label className="flex cursor-pointer items-center gap-2 text-sm font-bold text-stone-600 sm:col-span-2">
                <input
                  type="checkbox"
                  checked={saveAddress}
                  onChange={(e) => setSaveAddress(e.target.checked)}
                  className="h-4 w-4 accent-amber-500"
                />
                حفظ رقم الهاتف والعنوان في حسابي للطلبات القادمة
              </label>
            </div>
          </div>

          <div className="rounded-3xl bg-white p-6 shadow-sm ring-1 ring-amber-100">
            <h2 className="font-display flex items-center gap-2 text-lg font-black text-stone-900">
              <Banknote className="h-5 w-5 text-amber-500" /> طريقة الدفع
            </h2>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => setPayment("cod")}
                className={`flex items-start gap-3 rounded-2xl border-2 p-4 text-right transition ${payment === "cod" ? "border-amber-500 bg-amber-50 shadow-md" : "border-stone-100 hover:border-amber-200"}`}
              >
                <span className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl ${payment === "cod" ? "bg-amber-500 text-white" : "bg-stone-100 text-stone-500"}`}>
                  <Banknote className="h-6 w-6" />
                </span>
                <span>
                  <span className="flex items-center gap-2 font-black text-stone-800">
                    الدفع عند الاستلام
                    {payment === "cod" && <Check className="h-4 w-4 text-emerald-500" />}
                  </span>
                  <span className="mt-1 block text-[12px] leading-5 text-stone-500">ادفع نقداً عند وصول طلبك إليك</span>
                </span>
              </button>
              <button
                type="button"
                onClick={() => setPayment("cliq")}
                className={`flex items-start gap-3 rounded-2xl border-2 p-4 text-right transition ${payment === "cliq" ? "border-amber-500 bg-amber-50 shadow-md" : "border-stone-100 hover:border-amber-200"}`}
              >
                <span className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl ${payment === "cliq" ? "bg-amber-500 text-white" : "bg-stone-100 text-stone-500"}`}>
                  <CreditCard className="h-6 w-6" />
                </span>
                <span>
                  <span className="flex items-center gap-2 font-black text-stone-800">
                    CliQ كليك
                    {payment === "cliq" && <Check className="h-4 w-4 text-emerald-500" />}
                  </span>
                  <span className="mt-1 block text-[12px] leading-5 text-stone-500">تحويل فوري على رقم الهاتف وإدخال المرجع</span>
                </span>
              </button>
            </div>
            {payment === "cliq" && (
              <div className="anim-fade-up mt-3 space-y-3 rounded-2xl bg-sky-50 p-4 text-[13px] leading-6 text-sky-900 ring-1 ring-sky-200">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-[12px] font-bold text-sky-700">رقم الهاتف للتحويل عبر CliQ (رقم الموبايل):</p>
                    <p className="font-display text-xl font-black tracking-wide text-stone-900" dir="ltr">{settings.cliqNumber}</p>
                  </div>
                  <button
                    type="button"
                    onClick={copyCliq}
                    className="flex items-center gap-1.5 rounded-xl bg-white px-3.5 py-2 text-xs font-black text-sky-800 shadow-sm ring-1 ring-sky-200 transition hover:bg-sky-100"
                  >
                    {copiedCliq ? <Check className="h-4 w-4 text-emerald-600" /> : <Copy className="h-4 w-4" />}
                    {copiedCliq ? "تم النسخ" : "نسخ الرقم"}
                  </button>
                </div>
                <p className="text-[12px] text-sky-800">
                  حوّل المبلغ (<strong>{formatPrice(total)}</strong>) واكتب رقم المرجع أو اسم المحوّل أدناه لتسريع تأكيد الطلب:
                </p>
                <input
                  value={form.cliqReference}
                  onChange={(e) => setForm({ ...form, cliqReference: e.target.value })}
                  placeholder="رقم مرجع التحويل أو اسم صاحب الحساب (اختياري)"
                  className="w-full rounded-xl border border-sky-200 bg-white px-3.5 py-2.5 text-sm font-medium outline-none focus:border-sky-500"
                />
              </div>
            )}
          </div>
        </div>

        <div className="lg:col-span-2">
          <div className="sticky top-28 rounded-3xl bg-[#1c1410] p-6 text-white shadow-2xl">
            <h2 className="font-display flex items-center gap-2 text-lg font-black">
              <FileText className="h-5 w-5 text-amber-400" /> ملخص الطلب
            </h2>
            <div className="mt-4 max-h-64 space-y-3 overflow-y-auto pl-1">
              {cart.map((c) => {
                const p = c.product;
                const unitLabel = c.sizeLabel ?? p.unit;
                return (
                  <div key={c.productId + (c.sizeLabel ?? "")} className="flex items-center gap-3 rounded-2xl bg-white/5 p-2.5 ring-1 ring-white/10">
                    <img src={normalizeImgUrl(p.image)} alt={p.name} className="h-14 w-14 rounded-xl object-cover" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[13px] font-black">{p.name}</p>
                      <p className="text-[11px] text-stone-400">{unitLabel ? `${unitLabel} • ` : ""}الكمية: {c.qty}</p>
                    </div>
                    <p className="shrink-0 text-sm font-black text-amber-400">{formatPrice(c.price * c.qty)}</p>
                  </div>
                );
              })}
            </div>
            <div className="mt-4 space-y-2 border-t border-white/10 pt-4 text-sm font-bold">
              <div className="flex justify-between text-stone-300"><span>المجموع الفرعي</span><span>{formatPrice(subtotal)}</span></div>
              <div className="flex justify-between text-stone-300">
                <span className="flex items-center gap-1.5"><Truck className="h-4 w-4 text-amber-400" /> التوصيل ({form.gov})</span>
                <span>{formatPrice(shipping)}</span>
              </div>
              <div className="flex justify-between border-t border-dashed border-white/15 pt-3">
                <span className="font-display text-lg font-black">الإجمالي</span>
                <span className="font-display text-2xl font-black text-amber-400">{formatPrice(total)}</span>
              </div>
            </div>
            <button
              disabled={busy}
              onClick={submit}
              className="mt-5 flex w-full items-center justify-center gap-2 rounded-2xl bg-amber-500 py-4 text-[16px] font-black text-[#1c1410] shadow-xl transition hover:bg-amber-400 disabled:opacity-60"
            >
              {busy ? "جارٍ إرسال الطلب..." : "تأكيد وإرسال الطلب للإدارة"}
              {!busy && <ChevronLeft className="h-5 w-5" />}
            </button>
            <p className="mt-3 flex items-center justify-center gap-1.5 text-center text-[11px] font-bold leading-5 text-stone-400">
              <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-400" />
              {emailLive ? "سيصلك إيميل تأكيد فوراً على بريدك الإلكتروني" : "سيُسجَّل الطلب فوراً في لوحة الإدارة وحسابك"}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

export function SuccessPage() {
  const { lastOrder, go, toast, settings } = useStore();
  const [copiedId, setCopiedId] = useState(false);

  if (!lastOrder) {
    return (
      <div className="mx-auto max-w-xl px-4 py-20 text-center">
        <p className="font-display text-xl font-black">لا يوجد طلب حديث</p>
        <div className="mt-4 flex justify-center gap-3">
          <button onClick={() => go("account")} className="rounded-2xl bg-amber-500 px-7 py-3 text-sm font-black text-white">عرض طلباتي</button>
          <button onClick={() => go("shop")} className="rounded-2xl bg-[#1c1410] px-7 py-3 text-sm font-black text-white">المتجر</button>
        </div>
      </div>
    );
  }

  const copyId = async () => {
    try {
      await navigator.clipboard.writeText(lastOrder.id);
      setCopiedId(true);
      toast("تم نسخ رقم الطلب");
      setTimeout(() => setCopiedId(false), 2000);
    } catch { /* ignore */ }
  };

  return (
    <div className="min-h-screen bg-amber-50/40 py-12">
      <div className="mx-auto max-w-2xl px-4">
        <div className="anim-pop rounded-[2rem] bg-white p-8 text-center shadow-2xl ring-1 ring-amber-100 sm:p-10">
          <span className="mx-auto flex h-24 w-24 items-center justify-center rounded-full bg-emerald-100 text-emerald-600">
            <PartyPopper className="h-12 w-12" />
          </span>
          <h1 className="font-display mt-5 text-3xl font-black text-stone-900">شكراً لك! تم استلام طلبك</h1>
          <p className="mx-auto mt-2 max-w-md text-sm leading-7 text-stone-600">
            وصل طلبك مباشرة إلى لوحة إدارة المتجر وهو الآن <strong>قيد المراجعة</strong>. سنرسل لك كل تحديث على بريدك الإلكتروني{" "}
            <strong dir="ltr">{lastOrder.email}</strong>.
          </p>

          <div className="mt-6 flex items-center justify-center gap-3 rounded-2xl bg-stone-50 p-4 ring-1 ring-stone-100">
            <div className="text-right">
              <p className="text-[12px] font-bold text-stone-400">رقم الطلب</p>
              <p className="font-display text-2xl font-black tracking-wide text-stone-900" dir="ltr">{lastOrder.id}</p>
            </div>
            <button
              onClick={copyId}
              className="flex h-10 w-10 items-center justify-center rounded-xl bg-white text-stone-500 shadow transition hover:text-amber-600"
              aria-label="نسخ رقم الطلب"
            >
              {copiedId ? <Check className="h-5 w-5 text-emerald-500" /> : <Copy className="h-5 w-5" />}
            </button>
          </div>

          {lastOrder.paymentMethod === "cliq" && (
            <div className="mt-4 rounded-2xl bg-sky-50 p-4 text-right text-sm text-sky-900 ring-1 ring-sky-200">
              <strong>تذكير الدفع عبر CliQ:</strong> حوّل مبلغ <strong>{formatPrice(lastOrder.total)}</strong> إلى الرقم{" "}
              <strong dir="ltr">{settings.cliqNumber}</strong> مع ذكر رقم الطلب <strong dir="ltr">{lastOrder.id}</strong>.
              {lastOrder.cliqReference && <p className="mt-1 text-xs">المرجع المسجّل: {lastOrder.cliqReference}</p>}
            </div>
          )}

          <div className="mt-5 grid gap-2 text-right text-sm">
            {lastOrder.items.map((it, i) => (
              <div key={i} className="flex items-center justify-between gap-2 rounded-xl bg-stone-50 px-4 py-2 text-[13px]">
                <span className="font-bold text-stone-700">{it.name}{it.sizeLabel ? ` (${it.sizeLabel})` : ""} × {it.qty}</span>
                <span className="shrink-0 font-black text-stone-900">{formatPrice(it.lineTotal)}</span>
              </div>
            ))}
            <div className="flex justify-between rounded-xl bg-amber-50/60 px-4 py-2.5">
              <span className="font-bold text-stone-500">التوصيل إلى</span>
              <span className="font-black">{lastOrder.governorate} ({formatPrice(lastOrder.shipping)})</span>
            </div>
            <div className="flex justify-between rounded-xl bg-[#1c1410] px-4 py-3 text-white">
              <span className="font-bold">الإجمالي</span>
              <span className="font-display text-xl font-black text-amber-400">{formatPrice(lastOrder.total)}</span>
            </div>
          </div>

          <div className="mt-6 grid gap-2.5 sm:grid-cols-2">
            <button onClick={() => go("account")} className="flex items-center justify-center gap-2 rounded-2xl bg-amber-500 py-3.5 text-sm font-black text-white shadow-lg transition hover:bg-amber-600">
              <Package className="h-4 w-4" /> متابعة طلبي من حسابي
            </button>
            <button onClick={() => go("shop")} className="rounded-2xl bg-[#1c1410] py-3.5 text-sm font-black text-white transition hover:bg-stone-800">
              مواصلة التسوق
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export function WishlistPage() {
  const { wishlist, products, go } = useStore();
  const items = wishlist.map((id) => products.find((p) => p.id === id)).filter(Boolean) as Product[];

  return (
    <div className="mx-auto min-h-screen max-w-7xl px-4 py-12">
      <div className="text-center">
        <span className="inline-flex items-center gap-2 rounded-full bg-rose-100 px-4 py-1.5 text-[13px] font-black text-rose-600">
          <Heart className="h-4 w-4" /> المفضلة
        </span>
        <h1 className="font-display mt-3 text-3xl font-black text-stone-900">منتجاتك المفضلة</h1>
        <p className="mt-2 text-stone-500">{items.length} {items.length === 1 ? "منتج محفوظ" : "منتجات محفوظة"}</p>
      </div>

      {items.length === 0 ? (
        <div className="mx-auto mt-8 max-w-md rounded-3xl border-2 border-dashed border-amber-200 bg-amber-50/40 py-16 text-center">
          <Heart className="mx-auto h-14 w-14 text-amber-200" />
          <p className="font-display mt-3 text-lg font-black text-stone-700">لا توجد منتجات في المفضلة</p>
          <p className="mt-1 text-sm text-stone-500">اضغط على رمز القلب لحفظ منتجاتك المفضلة هنا</p>
          <button onClick={() => go("shop")} className="mt-5 rounded-2xl bg-[#1c1410] px-8 py-3 text-sm font-black text-white">
            تصفح المتجر
          </button>
        </div>
      ) : (
        <>
          <div className="mt-8 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {items.map((p, i) => (
              <div key={p.id} className="anim-fade-up" style={{ animationDelay: `${i * 60}ms` }}>
                <ProductCard product={p} />
              </div>
            ))}
          </div>
          <div className="mt-10 rounded-3xl bg-[#1c1410] p-6 text-center text-white">
            <div className="flex items-center justify-center gap-2">
              <Stars rating={5} size={16} />
              <p className="text-sm font-bold text-stone-300">منتجات مختارة بعناية — جودة مضمونة منذ 2018</p>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
