import { useCallback, useEffect, useState } from "react";
import {
  Package, User as UserIcon, Lock, LogOut, Check, Mail, MapPin,
  RefreshCw, XCircle, ChevronDown, Clock, ShieldCheck,
} from "lucide-react";
import {
  GOVERNORATES, ORDER_STATUS_INFO, ORDER_STEPS,
  formatDateAr, formatPrice, normalizeImgUrl, type Order, type User,
} from "../data/products";
import { api } from "../lib/api";
import { useStore } from "../store/StoreContext";

const inputCls =
  "w-full rounded-2xl border-2 border-stone-100 bg-stone-50/70 px-4 py-3 text-[15px] font-medium outline-none transition focus:border-amber-400 focus:bg-white";

export default function AccountPage() {
  const { user, authReady, setUser, logout, go, toast, setPostLoginPage } = useStore();
  const [tab, setTab] = useState<"orders" | "profile" | "password">("orders");
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [cancellingId, setCancellingId] = useState<string | null>(null);

  const [profile, setProfile] = useState({
    name: user?.name || "",
    phone: user?.phone || "",
    governorate: user?.governorate || "عمّان",
    address: user?.address || "",
  });
  const [savingProfile, setSavingProfile] = useState(false);

  const [pw, setPw] = useState({ currentPassword: "", newPassword: "", confirm: "" });
  const [savingPw, setSavingPw] = useState(false);

  useEffect(() => {
    if (user) {
      setProfile({
        name: user.name || "",
        phone: user.phone || "",
        governorate: user.governorate || "عمّان",
        address: user.address || "",
      });
    }
  }, [user]);

  const fetchOrders = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api<{ orders: Order[] }>("/api/orders/mine");
      setOrders(res.orders || []);
    } catch {
      toast("تعذّر تحميل الطلبات", undefined, "error");
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    if (user) fetchOrders();
  }, [user, fetchOrders]);

  if (!authReady) {
    return <div className="py-24 text-center text-sm font-bold text-stone-500">جارٍ التحميل...</div>;
  }

  if (!user) {
    return (
      <div className="mx-auto max-w-md px-4 py-20 text-center">
        <div className="rounded-[2rem] bg-white p-10 shadow-xl ring-1 ring-amber-100">
          <UserIcon className="mx-auto h-14 w-14 text-amber-400" />
          <h1 className="font-display mt-4 text-2xl font-black text-stone-900">سجّل دخولك أولاً</h1>
          <p className="mt-2 text-sm text-stone-500">لمتابعة طلباتك وإدارة بيانات حسابك</p>
          <button
            onClick={() => { setPostLoginPage("account"); go("login"); }}
            className="mt-6 rounded-2xl bg-[#1c1410] px-8 py-3.5 text-sm font-black text-white hover:bg-amber-500"
          >
            تسجيل الدخول
          </button>
        </div>
      </div>
    );
  }

  const cancelOrder = async (id: string) => {
    if (!window.confirm(`هل أنت متأكد من إلغاء الطلب ${id}؟`)) return;
    setCancellingId(id);
    try {
      const res = await api<{ order: Order }>(`/api/orders/${id}/cancel`, { method: "POST", body: {} });
      setOrders((prev) => prev.map((o) => (o.id === id ? res.order : o)));
      toast("تم إلغاء الطلب");
    } catch (err) {
      toast("تعذّر الإلغاء", err instanceof Error ? err.message : undefined, "error");
    } finally {
      setCancellingId(null);
    }
  };

  const saveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      const res = await api<{ user: User; message: string }>("/api/auth/profile", {
        method: "PATCH",
        body: profile,
      });
      setUser(res.user);
      toast(res.message);
    } catch (err) {
      toast("تعذّر الحفظ", err instanceof Error ? err.message : undefined, "error");
    } finally {
      setSavingProfile(false);
    }
  };

  const changePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (pw.newPassword !== pw.confirm) {
      toast("كلمتا المرور غير متطابقتين", undefined, "error");
      return;
    }
    setSavingPw(true);
    try {
      const res = await api<{ user: User; message: string }>("/api/auth/change-password", {
        body: { currentPassword: pw.currentPassword, newPassword: pw.newPassword },
      });
      setUser(res.user);
      setPw({ currentPassword: "", newPassword: "", confirm: "" });
      toast(res.message);
    } catch (err) {
      toast("تعذّر تغيير كلمة المرور", err instanceof Error ? err.message : undefined, "error");
    } finally {
      setSavingPw(false);
    }
  };

  return (
    <div className="min-h-screen bg-amber-50/40 pb-16">
      <div className="honeycomb-bg-dark bg-[#1c1410] py-10 text-white">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-4 px-4">
          <div className="flex items-center gap-4">
            <span className="flex h-16 w-16 items-center justify-center rounded-2xl bg-amber-500 font-display text-2xl font-black text-[#1c1410] shadow-lg">
              {user.name[0]}
            </span>
            <div>
              <h1 className="font-display text-2xl font-black">{user.name}</h1>
              <p className="mt-0.5 flex items-center gap-1.5 text-sm text-stone-300">
                <Mail className="h-4 w-4 text-amber-400" />
                <span dir="ltr">{user.email}</span>
                {user.emailVerified && (
                  <span className="rounded-full bg-emerald-500/20 px-2 py-0.5 text-[10px] font-black text-emerald-300">موثّق</span>
                )}
              </p>
            </div>
          </div>
          <div className="flex gap-2">
            {user.role === "admin" && (
              <button onClick={() => go("admin")} className="flex items-center gap-1.5 rounded-xl bg-amber-500 px-4 py-2.5 text-sm font-black text-[#1c1410] hover:bg-amber-400">
                <ShieldCheck className="h-4 w-4" /> لوحة الإدارة
              </button>
            )}
            <button onClick={logout} className="flex items-center gap-1.5 rounded-xl bg-white/10 px-4 py-2.5 text-sm font-bold text-white hover:bg-rose-500">
              <LogOut className="h-4 w-4" /> خروج
            </button>
          </div>
        </div>
      </div>

      <div className="mx-auto -mt-5 max-w-5xl px-4">
        <div className="flex flex-wrap gap-2 rounded-2xl bg-white p-2 shadow-lg ring-1 ring-amber-100">
          {[
            { id: "orders" as const, label: `طلباتي (${orders.length})`, icon: Package },
            { id: "profile" as const, label: "بياناتي وعنواني", icon: UserIcon },
            { id: "password" as const, label: "كلمة المرور", icon: Lock },
          ].map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`flex flex-1 items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-black transition ${
                tab === t.id ? "bg-[#1c1410] text-white shadow" : "text-stone-600 hover:bg-amber-50"
              }`}
            >
              <t.icon className="h-4 w-4" /> {t.label}
            </button>
          ))}
        </div>

        {tab === "orders" && (
          <div className="mt-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-xl font-black text-stone-900">سجل الطلبات وحالتها المباشرة</h2>
              <button onClick={fetchOrders} className="flex items-center gap-1.5 rounded-xl bg-white px-3.5 py-2 text-xs font-black text-stone-600 shadow-sm ring-1 ring-amber-100 hover:text-amber-700">
                <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} /> تحديث
              </button>
            </div>

            {loading ? (
              <div className="rounded-3xl bg-white py-16 text-center text-sm font-bold text-stone-400">جارٍ تحميل طلباتك...</div>
            ) : orders.length === 0 ? (
              <div className="rounded-3xl border-2 border-dashed border-amber-200 bg-white py-16 text-center">
                <Package className="mx-auto h-14 w-14 text-amber-200" />
                <p className="font-display mt-3 text-lg font-black text-stone-700">لا توجد طلبات بعد</p>
                <p className="mt-1 text-sm text-stone-500">عند إتمام طلبك الأول سيظهر هنا مع تتبّع حالته لحظة بلحظة</p>
                <button onClick={() => go("shop")} className="mt-5 rounded-2xl bg-amber-500 px-7 py-3 text-sm font-black text-white">
                  تسوق الآن
                </button>
              </div>
            ) : (
              orders.map((o) => {
                const st = ORDER_STATUS_INFO[o.status] || ORDER_STATUS_INFO.pending;
                return (
                  <div key={o.id} className="overflow-hidden rounded-3xl bg-white shadow-sm ring-1 ring-amber-100">
                    <div className="flex flex-wrap items-center justify-between gap-3 bg-[#1c1410] px-5 py-4 text-white">
                      <div>
                        <p className="font-display text-lg font-black" dir="ltr">{o.id}</p>
                        <p className="text-xs text-stone-400">
                          {formatDateAr(o.createdAt, true)} • {o.paymentMethod === "cliq" ? "CliQ" : "عند الاستلام"} •{" "}
                          <span className={o.paymentStatus === "paid" ? "text-emerald-400" : "text-amber-300"}>
                            {o.paymentStatus === "paid" ? "مدفوع" : "بانتظار الدفع"}
                          </span>
                        </p>
                      </div>
                      <span className={`rounded-full px-4 py-1.5 text-xs font-black ring-1 ${st.badgeCls}`}>
                        {st.label}
                      </span>
                    </div>

                    <div className="p-5">
                      {o.status !== "cancelled" && (
                        <div className="mb-5 grid grid-cols-5 gap-1">
                          {ORDER_STEPS.map((step, i) => {
                            const done = i <= st.step;
                            return (
                              <div key={step.key} className="flex flex-col items-center gap-1.5">
                                <span className={`flex h-8 w-8 items-center justify-center rounded-full text-xs font-black ${done ? "bg-emerald-500 text-white" : "bg-stone-100 text-stone-400"}`}>
                                  {i < st.step ? <Check className="h-4 w-4" /> : i + 1}
                                </span>
                                <span className={`text-center text-[10px] font-bold leading-tight ${done ? "text-stone-800" : "text-stone-400"}`}>
                                  {step.label}
                                </span>
                              </div>
                            );
                          })}
                        </div>
                      )}

                      <div className="space-y-2">
                        {o.items.map((it, i) => (
                          <div key={i} className="flex items-center gap-3 rounded-xl bg-stone-50 p-2">
                            <img src={normalizeImgUrl(it.image)} alt={it.name} className="h-11 w-11 rounded-lg object-cover" />
                            <p className="flex-1 truncate text-[13px] font-black text-stone-700">
                              {it.name} {it.sizeLabel ? `(${it.sizeLabel})` : ""} × {it.qty}
                            </p>
                            <p className="text-[13px] font-black text-amber-600">{formatPrice(it.lineTotal)}</p>
                          </div>
                        ))}
                      </div>

                      {o.history.length > 0 && (
                        <div className="mt-4 rounded-2xl bg-amber-50/70 p-4 ring-1 ring-amber-100">
                          <p className="mb-2 flex items-center gap-1.5 text-xs font-black text-amber-900">
                            <Clock className="h-3.5 w-3.5" /> سجل تحديثات الطلب
                          </p>
                          <div className="space-y-2">
                            {o.history.map((h) => (
                              <div key={h.id} className="flex flex-wrap items-start justify-between gap-2 border-b border-amber-100 pb-2 text-xs last:border-0 last:pb-0">
                                <div>
                                  <span className="font-black text-stone-800">{ORDER_STATUS_INFO[h.status]?.label || h.status}: </span>
                                  <span className="text-stone-600">{h.note}</span>
                                </div>
                                <span className="shrink-0 text-[11px] text-stone-400">{formatDateAr(h.createdAt, true)}</span>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-dashed border-amber-100 pt-3">
                        <span className="flex items-center gap-1.5 text-xs font-bold text-stone-500">
                          <MapPin className="h-4 w-4 text-amber-600" /> {o.governorate} — {o.address}
                        </span>
                        <div className="flex items-center gap-3">
                          {o.status === "pending" && (
                            <button
                              disabled={cancellingId === o.id}
                              onClick={() => cancelOrder(o.id)}
                              className="flex items-center gap-1 rounded-xl border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-black text-rose-600 hover:bg-rose-100 disabled:opacity-50"
                            >
                              <XCircle className="h-3.5 w-3.5" /> إلغاء الطلب
                            </button>
                          )}
                          <span className="font-display text-lg font-black text-stone-900">
                            الإجمالي: {formatPrice(o.total)}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        )}

        {tab === "profile" && (
          <form onSubmit={saveProfile} className="mt-6 grid gap-4 rounded-3xl bg-white p-7 shadow-sm ring-1 ring-amber-100 sm:grid-cols-2">
            <h2 className="font-display text-xl font-black text-stone-900 sm:col-span-2">تعديل بيانات الحساب</h2>
            <div>
              <label className="mb-1 block text-xs font-black text-stone-600">الاسم الكامل</label>
              <input required value={profile.name} onChange={(e) => setProfile({ ...profile, name: e.target.value })} className={inputCls} />
            </div>
            <div>
              <label className="mb-1 block text-xs font-black text-stone-600">البريد الإلكتروني (موثّق)</label>
              <input disabled dir="ltr" value={user.email} className={`${inputCls} cursor-not-allowed bg-stone-100 text-left text-stone-500`} />
            </div>
            <div>
              <label className="mb-1 block text-xs font-black text-stone-600">رقم الهاتف</label>
              <input dir="ltr" value={profile.phone} onChange={(e) => setProfile({ ...profile, phone: e.target.value })} placeholder="07XXXXXXXX" className={`${inputCls} text-left`} />
            </div>
            <div>
              <label className="mb-1 block text-xs font-black text-stone-600">المحافظة</label>
              <div className="relative">
                <select value={profile.governorate} onChange={(e) => setProfile({ ...profile, governorate: e.target.value })} className={`${inputCls} appearance-none pl-9`}>
                  {GOVERNORATES.map((g) => <option key={g} value={g}>{g}</option>)}
                </select>
                <ChevronDown className="pointer-events-none absolute left-3 top-1/2 h-4.5 w-4.5 -translate-y-1/2 text-stone-400" />
              </div>
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-black text-stone-600">العنوان التفصيلي</label>
              <input value={profile.address} onChange={(e) => setProfile({ ...profile, address: e.target.value })} placeholder="المنطقة، الشارع، أقرب معلم..." className={inputCls} />
            </div>
            <button disabled={savingProfile} className="rounded-2xl bg-[#1c1410] py-3.5 text-sm font-black text-white shadow-lg hover:bg-amber-500 disabled:opacity-60 sm:col-span-2 sm:w-56">
              {savingProfile ? "جارٍ الحفظ..." : "حفظ التغييرات"}
            </button>
          </form>
        )}

        {tab === "password" && (
          <form onSubmit={changePassword} className="mt-6 max-w-lg space-y-4 rounded-3xl bg-white p-7 shadow-sm ring-1 ring-amber-100">
            <h2 className="font-display text-xl font-black text-stone-900">تغيير كلمة المرور</h2>
            <div>
              <label className="mb-1 block text-xs font-black text-stone-600">كلمة المرور الحالية</label>
              <input type="password" required dir="ltr" value={pw.currentPassword} onChange={(e) => setPw({ ...pw, currentPassword: e.target.value })} className={`${inputCls} text-left`} />
            </div>
            <div>
              <label className="mb-1 block text-xs font-black text-stone-600">كلمة المرور الجديدة (8 أحرف فأكثر)</label>
              <input type="password" required minLength={8} dir="ltr" value={pw.newPassword} onChange={(e) => setPw({ ...pw, newPassword: e.target.value })} className={`${inputCls} text-left`} />
            </div>
            <div>
              <label className="mb-1 block text-xs font-black text-stone-600">تأكيد كلمة المرور الجديدة</label>
              <input type="password" required minLength={8} dir="ltr" value={pw.confirm} onChange={(e) => setPw({ ...pw, confirm: e.target.value })} className={`${inputCls} text-left`} />
            </div>
            <button disabled={savingPw} className="rounded-2xl bg-[#1c1410] px-8 py-3.5 text-sm font-black text-white shadow-lg hover:bg-amber-500 disabled:opacity-60">
              {savingPw ? "جارٍ التحديث..." : "تحديث كلمة المرور"}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
