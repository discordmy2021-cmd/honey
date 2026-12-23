import { useState } from "react";
import {
  X, Printer, Trash2, Send, Check, Clock, Mail, MapPin, Phone, CreditCard, Banknote,
} from "lucide-react";
import {
  ORDER_STATUS_INFO, ORDER_STEPS, formatDateAr, formatPrice, normalizeImgUrl,
  type Order, type OrderStatus, type StoreSettings,
} from "../../data/products";
import { api } from "../../lib/api";

const ALL_STATUSES: OrderStatus[] = [
  "pending", "confirmed", "preparing", "shipping", "delivered", "cancelled",
];

const QUICK_NOTES: Record<OrderStatus, string> = {
  pending: "تم استلام طلبك وهو قيد المراجعة.",
  confirmed: "تم تأكيد طلبك بنجاح وسنبدأ بتجهيزه قريباً.",
  preparing: "طلبك الآن قيد التجهيز والتغليف بعناية.",
  shipping: "تم تسليم طلبك لشركة التوصيل وهو في طريقه إليك.",
  delivered: "تم توصيل طلبك بنجاح. نتمنى أن ينال إعجابك!",
  cancelled: "تم إلغاء الطلب. لأي استفسار يرجى التواصل معنا.",
};

export function OrderDetailModal({
  order,
  settings,
  emailLive,
  onClose,
  onUpdated,
  onDeleted,
  toast,
}: {
  order: Order;
  settings: StoreSettings;
  emailLive: boolean;
  onClose: () => void;
  onUpdated: (o: Order) => void;
  onDeleted: (id: string) => void;
  toast: (t: string, d?: string, tone?: "success" | "error" | "info") => void;
}) {
  const [status, setStatus] = useState<OrderStatus>(order.status);
  const [paymentStatus, setPaymentStatus] = useState<"unpaid" | "paid">(order.paymentStatus);
  const [note, setNote] = useState("");
  const [sendEmail, setSendEmail] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const st = ORDER_STATUS_INFO[order.status] || ORDER_STATUS_INFO.pending;

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await api<{ order: Order; message: string; emailResult?: { mode?: string } }>(
        `/api/admin/orders/${encodeURIComponent(order.id)}`,
        {
          method: "PATCH",
          body: { status, paymentStatus, note, sendEmail },
        }
      );
      onUpdated(res.order);
      setNote("");
      toast(
        res.message,
        undefined,
        res.emailResult?.mode === "failed" ? "error" : "success"
      );
    } catch (err) {
      toast("تعذّر تحديث الطلب", err instanceof Error ? err.message : undefined, "error");
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    if (!window.confirm(`هل أنت متأكد من حذف الطلب ${order.id} نهائياً؟`)) return;
    setDeleting(true);
    try {
      await api(`/api/admin/orders/${encodeURIComponent(order.id)}`, { method: "DELETE" });
      toast("تم حذف الطلب");
      onDeleted(order.id);
    } catch (err) {
      toast("تعذّر الحذف", err instanceof Error ? err.message : undefined, "error");
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-3 backdrop-blur-sm sm:p-5">
      <div className="anim-pop flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-[2rem] bg-white shadow-2xl">
        {/* Header */}
        <div className="no-print flex flex-wrap items-center justify-between gap-3 bg-[#1c1410] px-6 py-4 text-white">
          <div className="flex items-center gap-3">
            <div>
              <p className="text-xs font-bold text-stone-400">تفاصيل الطلب</p>
              <h3 className="font-display text-xl font-black" dir="ltr">{order.id}</h3>
            </div>
            <span className={`rounded-full px-3.5 py-1 text-xs font-black ring-1 ${st.badgeCls}`}>
              {st.label}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="flex items-center gap-1.5 rounded-xl bg-white/10 px-3.5 py-2 text-xs font-black text-white transition hover:bg-amber-500 hover:text-[#1c1410]"
            >
              <Printer className="h-4 w-4" /> طباعة الفاتورة
            </button>
            <button
              type="button"
              disabled={deleting}
              onClick={remove}
              className="flex items-center gap-1.5 rounded-xl bg-rose-500/20 px-3 py-2 text-xs font-black text-rose-300 transition hover:bg-rose-600 hover:text-white disabled:opacity-50"
              aria-label="حذف الطلب"
            >
              <Trash2 className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={onClose}
              className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/10 text-white hover:bg-white/20"
              aria-label="إغلاق"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="grid flex-1 gap-6 overflow-y-auto p-6 lg:grid-cols-5">
          {/* Printable Invoice */}
          <div className="print-invoice space-y-5 lg:col-span-3">
            <div className="flex items-start justify-between border-b border-amber-100 pb-4">
              <div>
                <h2 className="font-display text-xl font-black text-stone-900">{settings.storeName}</h2>
                <p className="mt-0.5 text-xs text-stone-500" dir="ltr">{settings.phoneDisplay} • {settings.contactEmail}</p>
              </div>
              <div className="text-left">
                <p className="text-xs font-bold text-stone-400">فاتورة طلب</p>
                <p className="font-display text-lg font-black text-stone-900" dir="ltr">{order.id}</p>
                <p className="text-[11px] text-stone-500">{formatDateAr(order.createdAt, true)}</p>
              </div>
            </div>

            {order.status !== "cancelled" && (
              <div className="no-print grid grid-cols-5 gap-1">
                {ORDER_STEPS.map((step, i) => {
                  const done = i <= st.step;
                  return (
                    <div key={step.key} className="flex flex-col items-center gap-1">
                      <span className={`flex h-7 w-7 items-center justify-center rounded-full text-[11px] font-black ${done ? "bg-emerald-500 text-white" : "bg-stone-100 text-stone-400"}`}>
                        {i < st.step ? <Check className="h-3.5 w-3.5" /> : i + 1}
                      </span>
                      <span className={`text-center text-[10px] font-bold ${done ? "text-stone-800" : "text-stone-400"}`}>
                        {step.label}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}

            <div className="grid gap-3 rounded-2xl bg-stone-50 p-4 text-sm ring-1 ring-stone-100 sm:grid-cols-2">
              <div>
                <p className="text-[11px] font-black text-stone-400">بيانات العميل</p>
                <p className="mt-1 font-black text-stone-900">{order.name}</p>
                <p className="mt-0.5 flex items-center gap-1.5 text-xs text-stone-600">
                  <Mail className="h-3.5 w-3.5 text-amber-600" /> <span dir="ltr">{order.email}</span>
                </p>
                <p className="mt-0.5 flex items-center gap-1.5 text-xs text-stone-600">
                  <Phone className="h-3.5 w-3.5 text-amber-600" /> <span dir="ltr">{order.phone}</span>
                </p>
              </div>
              <div>
                <p className="text-[11px] font-black text-stone-400">عنوان التوصيل والدفع</p>
                <p className="mt-1 flex items-start gap-1.5 text-xs font-bold text-stone-700">
                  <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600" />
                  <span>{order.governorate} — {order.address}</span>
                </p>
                <p className="mt-1.5 flex items-center gap-1.5 text-xs font-black text-stone-700">
                  {order.paymentMethod === "cliq" ? <CreditCard className="h-3.5 w-3.5 text-sky-600" /> : <Banknote className="h-3.5 w-3.5 text-emerald-600" />}
                  {order.paymentMethod === "cliq" ? "CliQ كليك" : "الدفع عند الاستلام"}
                  <span className={`rounded-full px-2 py-0.5 text-[10px] ${order.paymentStatus === "paid" ? "bg-emerald-100 text-emerald-700" : "bg-amber-100 text-amber-800"}`}>
                    {order.paymentStatus === "paid" ? "مدفوع" : "غير مدفوع"}
                  </span>
                </p>
                {order.cliqReference && (
                  <p className="mt-1 rounded-lg bg-sky-50 px-2 py-1 text-[11px] font-bold text-sky-800">
                    مرجع CliQ: {order.cliqReference}
                  </p>
                )}
              </div>
              {order.notes && (
                <div className="border-t border-stone-200 pt-2 text-xs text-stone-700 sm:col-span-2">
                  <strong>ملاحظة العميل:</strong> {order.notes}
                </div>
              )}
            </div>

            <div className="overflow-hidden rounded-2xl border border-stone-100">
              <table className="w-full text-right text-sm">
                <thead className="bg-stone-50 text-xs font-black text-stone-500">
                  <tr>
                    <th className="px-3 py-2.5">المنتج</th>
                    <th className="px-3 py-2.5 text-center">الكمية</th>
                    <th className="px-3 py-2.5">السعر</th>
                    <th className="px-3 py-2.5">الإجمالي</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100 text-xs">
                  {order.items.map((it, i) => (
                    <tr key={i}>
                      <td className="px-3 py-2.5">
                        <div className="flex items-center gap-2.5">
                          <img src={normalizeImgUrl(it.image)} alt={it.name} className="no-print h-10 w-10 rounded-lg object-cover" />
                          <div>
                            <p className="font-black text-stone-800">{it.name}</p>
                            {it.sizeLabel && <p className="text-[11px] text-stone-500">{it.sizeLabel}</p>}
                          </div>
                        </div>
                      </td>
                      <td className="px-3 py-2.5 text-center font-black">{it.qty}</td>
                      <td className="px-3 py-2.5 text-stone-600">{formatPrice(it.unitPrice)}</td>
                      <td className="px-3 py-2.5 font-black text-stone-900">{formatPrice(it.lineTotal)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <div className="space-y-1.5 border-t border-stone-100 bg-amber-50/40 px-4 py-3 text-xs font-bold">
                <div className="flex justify-between text-stone-600">
                  <span>المجموع الفرعي</span>
                  <span>{formatPrice(order.subtotal)}</span>
                </div>
                <div className="flex justify-between text-stone-600">
                  <span>التوصيل ({order.governorate})</span>
                  <span>{formatPrice(order.shipping)}</span>
                </div>
                <div className="flex justify-between border-t border-dashed border-amber-200 pt-2 text-base font-black text-stone-900">
                  <span>الإجمالي المطلوب</span>
                  <span className="text-amber-700">{formatPrice(order.total)}</span>
                </div>
              </div>
            </div>
          </div>

          {/* Admin Update Form & History */}
          <div className="no-print space-y-5 lg:col-span-2">
            <form onSubmit={save} className="space-y-4 rounded-3xl bg-amber-50/60 p-5 ring-1 ring-amber-100">
              <h4 className="font-display text-base font-black text-stone-900">تحديث الحالة وإشعار العميل</h4>

              <div>
                <label className="mb-1 block text-xs font-black text-stone-600">حالة الطلب</label>
                <select
                  value={status}
                  onChange={(e) => {
                    const next = e.target.value as OrderStatus;
                    setStatus(next);
                    if (!note || Object.values(QUICK_NOTES).includes(note)) {
                      setNote(QUICK_NOTES[next]);
                    }
                  }}
                  className="w-full rounded-xl border-2 border-white bg-white px-3 py-2.5 text-sm font-black text-stone-800 shadow-sm outline-none focus:border-amber-400"
                >
                  {ALL_STATUSES.map((s) => (
                    <option key={s} value={s}>{ORDER_STATUS_INFO[s].label}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-black text-stone-600">حالة الدفع</label>
                <div className="grid grid-cols-2 gap-2">
                  {[
                    { v: "unpaid" as const, l: "غير مدفوع" },
                    { v: "paid" as const, l: "مدفوع ✓" },
                  ].map((opt) => (
                    <button
                      key={opt.v}
                      type="button"
                      onClick={() => setPaymentStatus(opt.v)}
                      className={`rounded-xl py-2 text-xs font-black transition ${
                        paymentStatus === opt.v
                          ? opt.v === "paid"
                            ? "bg-emerald-600 text-white shadow"
                            : "bg-[#1c1410] text-white shadow"
                          : "bg-white text-stone-600 ring-1 ring-stone-200"
                      }`}
                    >
                      {opt.l}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-black text-stone-600">رسالة / ملاحظة للعميل (اختياري)</label>
                <textarea
                  rows={3}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="مثال: سيصلك المندوب غداً بين الساعة 2 و 5 مساءً..."
                  className="w-full resize-none rounded-xl border-2 border-white bg-white p-3 text-sm font-medium shadow-sm outline-none focus:border-amber-400"
                />
              </div>

              <label className="flex cursor-pointer items-start gap-2.5 rounded-xl bg-white p-3 text-xs font-bold text-stone-700 ring-1 ring-amber-100">
                <input
                  type="checkbox"
                  checked={sendEmail}
                  onChange={(e) => setSendEmail(e.target.checked)}
                  className="mt-0.5 h-4 w-4 accent-amber-500"
                />
                <span>
                  إرسال إيميل تحديث إلى <strong dir="ltr">{order.email}</strong>
                  {!emailLive && (
                    <span className="mt-0.5 block text-[11px] font-medium text-amber-700">
                      (وضع المعاينة: سيُحفظ في تبويب «سجل الإيميلات» حتى تفعيل Resend)
                    </span>
                  )}
                </span>
              </label>

              <button
                disabled={saving}
                type="submit"
                className="flex w-full items-center justify-center gap-2 rounded-2xl bg-[#1c1410] py-3.5 text-sm font-black text-white shadow-lg transition hover:bg-amber-500 disabled:opacity-60"
              >
                <Send className="h-4 w-4" /> {saving ? "جارٍ الحفظ..." : sendEmail ? "حفظ وإرسال التحديث" : "حفظ التحديث"}
              </button>
            </form>

            <div className="rounded-3xl bg-white p-5 ring-1 ring-stone-100">
              <h4 className="mb-3 flex items-center gap-1.5 text-xs font-black text-stone-700">
                <Clock className="h-4 w-4 text-amber-500" /> سجل التحديثات ({order.history.length})
              </h4>
              <div className="max-h-60 space-y-2.5 overflow-y-auto pl-1">
                {order.history.length === 0 ? (
                  <p className="text-xs text-stone-400">لا توجد تحديثات مسجّلة بعد.</p>
                ) : (
                  order.history.map((h) => (
                    <div key={h.id} className="rounded-xl bg-stone-50 p-3 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-black text-stone-800">{ORDER_STATUS_INFO[h.status]?.label || h.status}</span>
                        {h.emailSent && (
                          <span className="flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-black text-emerald-700">
                            <Mail className="h-3 w-3" /> أُرسل إيميل
                          </span>
                        )}
                      </div>
                      {h.note && <p className="mt-1 leading-5 text-stone-600">{h.note}</p>}
                      <p className="mt-1 text-[10px] text-stone-400">
                        {h.updatedBy} • {formatDateAr(h.createdAt, true)}
                      </p>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
