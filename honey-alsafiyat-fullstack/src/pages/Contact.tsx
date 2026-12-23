import { useEffect, useRef, useState } from "react";
import {
  Phone, Mail, MapPin, ShoppingBag, Send, Check, Truck, Banknote,
  CreditCard, PackageCheck, MessageCircle, ChevronDown,
} from "lucide-react";
import { buildFaqs, formatPrice } from "../data/products";
import { api } from "../lib/api";
import { useStore } from "../store/StoreContext";
import { SectionHead } from "../components/layout";

function useReveal() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const els = ref.current?.querySelectorAll(".reveal");
    if (!els) return;
    const obs = new IntersectionObserver(
      (entries) => entries.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("visible"); obs.unobserve(e.target); } }),
      { threshold: 0.1 }
    );
    els.forEach((el) => obs.observe(el));
    return () => obs.disconnect();
  }, []);
  return ref;
}

export default function Contact() {
  const { go, toast, settings, user } = useStore();
  const ref = useReveal();
  const faqs = buildFaqs(settings);
  const [open, setOpen] = useState(0);
  const [form, setForm] = useState({
    name: user?.name || "",
    email: user?.email || "",
    phone: user?.phone || "",
    topic: "استفسار عن منتج",
    message: "",
  });
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);

  useEffect(() => {
    if (user) {
      setForm((f) => ({
        ...f,
        name: f.name || user.name || "",
        email: f.email || user.email || "",
        phone: f.phone || user.phone || "",
      }));
    }
  }, [user]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim() || !form.email.trim() || !form.message.trim()) {
      toast("يرجى تعبئة الاسم والبريد الإلكتروني والرسالة", undefined, "error");
      return;
    }
    setBusy(true);
    try {
      const res = await api<{ message: string }>("/api/store/contact", { body: form });
      setSent(true);
      toast("تم إرسال رسالتك", res.message);
    } catch (err) {
      toast("تعذّر إرسال الرسالة", err instanceof Error ? err.message : undefined, "error");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div ref={ref}>
      <div className="honeycomb-bg bg-gradient-to-b from-amber-50 to-[#fffdf7] pb-14 pt-12">
        <div className="mx-auto grid max-w-7xl items-center gap-10 px-4 lg:grid-cols-2">
          <div className="anim-fade-up">
            <span className="inline-flex items-center gap-2 rounded-full border border-amber-200 bg-white px-4 py-1.5 text-[13px] font-black text-amber-700 shadow-sm">
              نحن قريبون منك
            </span>
            <h1 className="font-display mt-4 text-4xl font-black leading-snug text-stone-900 sm:text-5xl">
              تواصل معنا بالطريقة الأنسب لك
            </h1>
            <p className="mt-4 leading-8 text-stone-600">
              للاستفسار عن منتج، متابعة طلب، أو أي سؤال عن التوصيل والدفع — أرسل لنا رسالة من النموذج أدناه وستصل مباشرة لفريق الإدارة لنرد عليك عبر البريد الإلكتروني.
            </p>
            <p className="mt-2 font-bold text-stone-700">صفو الصافيات في عمّان، ونوفر التوصيل لجميع أنحاء الأردن.</p>
            <div className="mt-6 flex flex-wrap gap-3">
              <a href={`tel:+${settings.whatsapp}`} className="flex items-center gap-2 rounded-2xl bg-[#1c1410] px-7 py-3.5 text-[15px] font-black text-white shadow-xl transition hover:bg-stone-800">
                <Phone className="h-5 w-5 text-amber-400" /> اتصل الآن
              </a>
              <a href={`mailto:${settings.contactEmail}`} className="flex items-center gap-2 rounded-2xl border-2 border-amber-300 bg-white px-7 py-3.5 text-[15px] font-black text-stone-800 transition hover:bg-amber-50">
                <Mail className="h-5 w-5 text-amber-600" /> أرسل بريداً
              </a>
            </div>
          </div>
          <div className="anim-fade-up relative" style={{ animationDelay: "0.15s" }}>
            <img
              src="/images/437A0471-professional.jpg"
              alt="تواصل مع صفو الصافيات"
              className="mx-auto aspect-square w-full max-w-md rounded-[2rem] object-cover shadow-2xl ring-8 ring-amber-200/50"
            />
          </div>
        </div>
      </div>

      <div className="mx-auto -mt-4 grid max-w-6xl gap-4 px-4 md:grid-cols-3">
        {[
          { i: Phone, bg: "bg-[#1c1410]", t: "الهاتف", d: "للاستفسارات السريعة والمتابعة.", v: settings.phoneDisplay, ltr: true, href: `tel:+${settings.whatsapp}` },
          { i: Mail, bg: "bg-amber-500", t: "البريد الإلكتروني", d: "للتواصل الكتابي والاستفسارات العامة.", v: settings.contactEmail, ltr: true, href: `mailto:${settings.contactEmail}` },
          { i: MapPin, bg: "bg-emerald-600", t: "الموقع والتوصيل", d: "عمّان، الأردن — توصيل لجميع المحافظات.", v: "اذهب إلى المتجر", ltr: false, href: "" },
        ].map((c) => (
          <div key={c.t} className="reveal rounded-3xl border border-amber-100 bg-white p-6 text-center shadow-lg transition hover:-translate-y-1">
            <span className={`mx-auto flex h-14 w-14 items-center justify-center rounded-2xl text-white shadow-lg ${c.bg}`}>
              <c.i className="h-6 w-6" />
            </span>
            <h3 className="font-display mt-4 text-lg font-black text-stone-900">{c.t}</h3>
            <p className="mt-1 text-[13px] text-stone-500">{c.d}</p>
            {c.href ? (
              <a href={c.href} dir={c.ltr ? "ltr" : "rtl"} className="mt-3 inline-block rounded-xl bg-amber-50 px-4 py-2 text-sm font-black text-amber-700 transition hover:bg-amber-100">
                {c.v}
              </a>
            ) : (
              <button onClick={() => go("shop")} className="mt-3 inline-flex items-center gap-1.5 rounded-xl bg-amber-50 px-4 py-2 text-sm font-black text-amber-700 transition hover:bg-amber-100">
                <ShoppingBag className="h-4 w-4" /> {c.v}
              </button>
            )}
          </div>
        ))}
      </div>

      <div className="mx-auto max-w-7xl px-4 py-16">
        <SectionHead kicker="الشحن والدفع باختصار" title="معلومات مهمة قبل الطلب" />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { n: "1", i: Truck, t: "التوصيل", d: "متاح لجميع أنحاء الأردن." },
            { n: "2", i: PackageCheck, t: "رسوم الشحن", d: `${formatPrice(settings.shippingFee)} ثابتة لجميع المحافظات.` },
            { n: "3", i: Banknote, t: "الدفع عند الاستلام", d: "ادفع قيمة الطلب عند وصوله إليك." },
            { n: "4", i: CreditCard, t: "CliQ كليك", d: `التحويل على الرقم ${settings.cliqNumber} مع ذكر المرجع.` },
          ].map((s) => (
            <div key={s.n} className="reveal rounded-3xl bg-[#1c1410] p-6 text-white shadow-lg">
              <div className="flex items-center justify-between">
                <s.i className="h-8 w-8 text-amber-400" />
                <span className="font-display text-3xl font-black text-white/10">{s.n}</span>
              </div>
              <h3 className="font-display mt-3 font-black">{s.t}</h3>
              <p className="mt-1 text-[13px] text-stone-300">{s.d}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Message form -> Admin inbox */}
      <div className="mx-auto max-w-7xl px-4 pb-16">
        <div className="reveal grid overflow-hidden rounded-[2rem] bg-white shadow-2xl shadow-amber-100 ring-1 ring-amber-100 lg:grid-cols-5">
          <div className="honeycomb-bg-dark bg-[#1c1410] p-8 text-white lg:col-span-2 lg:p-10">
            <h2 className="font-display text-2xl font-black">أرسل لنا رسالة</h2>
            <p className="mt-2 text-sm leading-7 text-stone-300">
              تصل رسالتك مباشرة إلى لوحة إدارة المتجر، وسنرد عليك عبر بريدك الإلكتروني بأقرب وقت.
            </p>
            <ul className="mt-6 space-y-3 text-sm">
              {["تصل الإدارة فوراً مع إشعار", "أرفق رقم طلبك لمتابعة أسرع", "استشرنا مجاناً قبل الشراء"].map((t) => (
                <li key={t} className="flex items-center gap-2.5 font-bold text-stone-200">
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-amber-500 text-[#1c1410]"><Check className="h-3.5 w-3.5" /></span>
                  {t}
                </li>
              ))}
            </ul>
            {settings.showWhatsappFloat && (
              <a
                href={`https://wa.me/${settings.whatsapp}`}
                target="_blank"
                rel="noreferrer"
                className="mt-7 flex items-center justify-center gap-2 rounded-2xl bg-emerald-500/20 py-3.5 text-sm font-black text-emerald-300 ring-1 ring-emerald-500/40 transition hover:bg-emerald-500 hover:text-white"
              >
                <MessageCircle className="h-4 w-4" /> واتساب للاستفسارات السريعة فقط
              </a>
            )}
          </div>
          <div className="p-8 lg:col-span-3 lg:p-10">
            {sent ? (
              <div className="anim-pop flex h-full min-h-64 flex-col items-center justify-center gap-3 text-center">
                <span className="flex h-20 w-20 items-center justify-center rounded-full bg-emerald-100 text-emerald-600">
                  <Check className="h-10 w-10" />
                </span>
                <h3 className="font-display text-2xl font-black text-stone-900">تم استلام رسالتك بنجاح!</h3>
                <p className="max-w-md text-sm leading-7 text-stone-500">
                  شكراً يا {form.name}، وصلت رسالتك إلى فريق الإدارة وسنرد عليك على البريد{" "}
                  <strong dir="ltr">{form.email}</strong> بأقرب وقت.
                </p>
                <button
                  type="button"
                  onClick={() => { setSent(false); setForm((f) => ({ ...f, message: "" })); }}
                  className="mt-2 rounded-2xl bg-[#1c1410] px-6 py-3 text-sm font-black text-white"
                >
                  إرسال رسالة جديدة
                </button>
              </div>
            ) : (
              <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-[13px] font-black text-stone-700">الاسم الكامل *</label>
                  <input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="مثال: أحمد محمد" className="w-full rounded-2xl border-2 border-stone-100 bg-stone-50/50 px-4 py-3 text-[15px] font-medium outline-none transition focus:border-amber-400 focus:bg-white" />
                </div>
                <div>
                  <label className="mb-1.5 block text-[13px] font-black text-stone-700">البريد الإلكتروني *</label>
                  <input required type="email" dir="ltr" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} placeholder="name@example.com" className="w-full rounded-2xl border-2 border-stone-100 bg-stone-50/50 px-4 py-3 text-left text-[15px] font-medium outline-none transition focus:border-amber-400 focus:bg-white" />
                </div>
                <div className="sm:col-span-2">
                  <label className="mb-1.5 block text-[13px] font-black text-stone-700">رقم الهاتف (اختياري)</label>
                  <input type="tel" dir="ltr" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="07XXXXXXXX" className="w-full rounded-2xl border-2 border-stone-100 bg-stone-50/50 px-4 py-3 text-left text-[15px] font-medium outline-none transition focus:border-amber-400 focus:bg-white" />
                </div>
                <div className="sm:col-span-2">
                  <label className="mb-1.5 block text-[13px] font-black text-stone-700">نوع الاستفسار</label>
                  <div className="flex flex-wrap gap-2">
                    {["استفسار عن منتج", "متابعة طلب", "التوصيل", "الدفع عبر CliQ", "طلب جملة / هدايا"].map((t) => (
                      <button key={t} type="button" onClick={() => setForm({ ...form, topic: t })} className={`rounded-full px-4 py-2 text-[13px] font-black transition ${form.topic === t ? "bg-amber-500 text-white shadow" : "bg-stone-100 text-stone-600 hover:bg-amber-50"}`}>
                        {t}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="sm:col-span-2">
                  <label className="mb-1.5 block text-[13px] font-black text-stone-700">الرسالة *</label>
                  <textarea required value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} rows={4} placeholder="اكتب تفاصيل استفسارك هنا..." className="w-full resize-none rounded-2xl border-2 border-stone-100 bg-stone-50/50 px-4 py-3 text-[15px] font-medium outline-none transition focus:border-amber-400 focus:bg-white" />
                </div>
                <button disabled={busy} type="submit" className="flex items-center justify-center gap-2 rounded-2xl bg-[#1c1410] py-4 text-[15px] font-black text-white shadow-xl transition hover:bg-amber-500 disabled:opacity-60 sm:col-span-2">
                  <Send className="h-5 w-5" /> {busy ? "جارٍ الإرسال..." : "إرسال الرسالة للإدارة"}
                </button>
              </form>
            )}
          </div>
        </div>
      </div>

      {/* FAQ */}
      <div className="bg-amber-50/60 py-16">
        <div className="mx-auto max-w-3xl px-4">
          <SectionHead kicker="أسئلة شائعة" title="إجابات سريعة" />
          <div className="space-y-3">
            {faqs.map((f, i) => (
              <div key={f.q} className="overflow-hidden rounded-2xl border border-amber-100 bg-white shadow-sm">
                <button onClick={() => setOpen(open === i ? -1 : i)} className="flex w-full items-center justify-between gap-4 px-6 py-4 text-right font-black text-stone-800">
                  <span>{f.q}</span>
                  <ChevronDown className={`h-5 w-5 shrink-0 text-amber-600 transition ${open === i ? "rotate-180" : ""}`} />
                </button>
                {open === i && <p className="px-6 pb-5 text-sm leading-7 text-stone-600">{f.a}</p>}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
