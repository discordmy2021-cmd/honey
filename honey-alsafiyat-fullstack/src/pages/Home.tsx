import { useEffect, useRef, useState } from "react";
import {
  ShoppingBag, Truck, Banknote, LayoutGrid, MousePointerClick, ChevronLeft,
  BadgeCheck, Leaf, HeartHandshake, Star, Quote, Phone, Check, Hexagon,
  Apple, Heart, Sparkles, ArrowLeft, Flame, Award, PackageCheck,
} from "lucide-react";
import { TESTIMONIALS, buildFaqs, countProductsAr, formatPrice } from "../data/products";
import { useStore } from "../store/StoreContext";
import { ProductCard, Stars } from "../components/shop";
import { SectionHead } from "../components/layout";

const CAT_ICONS: Record<string, typeof Hexagon> = {
  hexagon: Hexagon,
  apple: Apple,
  heart: Heart,
  sparkles: Sparkles,
};

function useReveal(dep: number) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const els = ref.current?.querySelectorAll(".reveal:not(.visible)");
    if (!els || els.length === 0) return;
    const obs = new IntersectionObserver(
      (entries) => entries.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("visible"); obs.unobserve(e.target); } }),
      { threshold: 0.08 }
    );
    els.forEach((el) => obs.observe(el));
    return () => obs.disconnect();
  }, [dep]);
  return ref;
}

function Bee({ className = "", style }: { className?: string; style?: React.CSSProperties }) {
  return (
    <svg viewBox="0 0 60 50" className={className} style={style}>
      <ellipse cx="30" cy="30" rx="13" ry="11" fill="#1c1410" />
      <path d="M24 21 L24 39 M30 19 L30 41 M36 21 L36 39" stroke="#fbbf24" strokeWidth="4" />
      <ellipse cx="23" cy="12" rx="8" ry="10" fill="#fff" opacity="0.85" transform="rotate(-20 23 12)" />
      <ellipse cx="37" cy="12" rx="8" ry="10" fill="#fff" opacity="0.85" transform="rotate(20 37 12)" />
      <circle cx="43" cy="27" r="2.5" fill="#fff" />
    </svg>
  );
}

function Hero() {
  const { go, setShopCategory, products, settings } = useStore();
  const heroImg = "/images/437A0431-professional.jpg";
  const combImg = "/images/honeycomb-hive.jpg";
  return (
    <section className="honeycomb-bg relative overflow-hidden bg-gradient-to-b from-amber-50 via-[#fffdf7] to-[#fffdf7]">
      <div className="pointer-events-none absolute -left-20 top-10 h-72 w-72 rounded-full bg-amber-200/40 blur-3xl" />
      <div className="pointer-events-none absolute -right-16 bottom-0 h-80 w-80 rounded-full bg-orange-200/30 blur-3xl" />
      <Bee className="animate-bee pointer-events-none absolute left-[8%] top-24 hidden w-12 opacity-60 md:block" />
      <Bee className="animate-float pointer-events-none absolute bottom-32 left-[42%] hidden w-8 opacity-40 lg:block" />

      <div className="mx-auto grid max-w-7xl items-center gap-10 px-4 pb-14 pt-10 lg:grid-cols-2 lg:pt-16">
        <div className="anim-fade-up">
          <div className="inline-flex items-center gap-2 rounded-full border border-amber-200 bg-white/80 px-4 py-2 text-[13px] font-black text-amber-700 shadow-sm backdrop-blur">
            <Flame className="h-4 w-4 text-orange-500" />
            عسل ومنتجات نحل • منذ 2018 • عمّان، الأردن
          </div>
          <h1 className="font-display mt-5 text-4xl font-black leading-[1.25] text-stone-900 sm:text-5xl lg:text-[3.4rem]">
            من خلية واحدة
            <br />
            بدأت <span className="relative inline-block text-amber-500">
              الحكاية
              <svg viewBox="0 0 200 14" className="absolute -bottom-1 right-0 w-full" preserveAspectRatio="none">
                <path d="M2 10 Q 100 -4 198 8" stroke="#f59e0b" strokeWidth="5" fill="none" strokeLinecap="round" opacity="0.5" />
              </svg>
            </span>
          </h1>
          <p className="mt-5 max-w-xl text-[17px] leading-8 text-stone-600">
            منذ عام 2018 بدأت صفو الصافيات من خلية واحدة، واليوم نقدم تشكيلة من
            <span className="font-black text-stone-800"> العسل الطبيعي ومنتجات النحل والعناية الشخصية </span>
            بعناية وجودة نثق بها — اطلب بسهولة واستلم أينما كنت في الأردن.
          </p>

          <div className="mt-7 flex flex-wrap gap-3">
            <button
              onClick={() => { setShopCategory("all"); go("shop"); }}
              className="group relative flex items-center gap-2 overflow-hidden rounded-2xl bg-[#1c1410] px-8 py-4 text-[16px] font-black text-white shadow-2xl shadow-stone-300 transition hover:bg-amber-500 hover:shadow-amber-200"
            >
              <span className="absolute inset-y-0 w-16 bg-white/20 blur-md animate-shine" />
              <ShoppingBag className="h-5 w-5" />
              تسوق الآن
              <ChevronLeft className="h-5 w-5 transition group-hover:-translate-x-1" />
            </button>
            <button
              onClick={() => go("about")}
              className="flex items-center gap-2 rounded-2xl border-2 border-stone-200 bg-white px-8 py-4 text-[16px] font-black text-stone-700 transition hover:border-amber-400 hover:text-amber-700"
            >
              قصتنا
            </button>
          </div>

          <div className="mt-8 grid max-w-lg grid-cols-3 gap-3">
            {[
              { n: `${products.length}`, l: "منتجاً متوفراً" },
              { n: "2018", l: "عام الانطلاق" },
              { n: "كل الأردن", l: "نطاق التوصيل" },
            ].map((s) => (
              <div key={s.l} className="rounded-2xl border border-amber-100 bg-white/70 px-3 py-3 text-center shadow-sm backdrop-blur">
                <p className="font-display text-xl font-black text-amber-600 sm:text-2xl">{s.n}</p>
                <p className="mt-0.5 text-[11px] font-bold text-stone-500 sm:text-xs">{s.l}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="anim-fade-up relative mx-auto w-full max-w-md lg:max-w-none" style={{ animationDelay: "0.15s" }}>
          <div className="animate-float-slow relative">
            <div className="hex-clip mx-auto aspect-square w-[86%] bg-gradient-to-br from-amber-300 via-amber-400 to-orange-500 p-2.5 shadow-2xl shadow-amber-300/50">
              <div className="hex-clip h-full w-full overflow-hidden bg-amber-100">
                <img src={heroImg} alt="عسل صفو الصافيات" className="h-full w-full object-cover" />
              </div>
            </div>
            <div className="animate-float absolute -right-2 top-6 hidden w-36 rotate-6 overflow-hidden rounded-2xl border-4 border-white shadow-xl sm:block">
              <img src={combImg} alt="خلية نحل" className="aspect-square w-full object-cover" />
            </div>
            <div className="anim-pop absolute -left-1 bottom-10 flex items-center gap-3 rounded-2xl bg-white/95 p-3 pr-4 shadow-2xl backdrop-blur" style={{ animationDelay: "0.5s" }}>
              <span className="flex h-11 w-11 items-center justify-center rounded-full bg-emerald-100 text-emerald-600">
                <PackageCheck className="h-6 w-6" />
              </span>
              <div>
                <p className="text-sm font-black text-stone-800">طبيعي 100%</p>
                <div className="flex items-center gap-1">
                  <Stars rating={5} size={12} />
                  <span className="text-[11px] font-bold text-stone-400">+2000 زبون سعيد</span>
                </div>
              </div>
            </div>
            <div className="anim-pop absolute -left-2 top-4 flex items-center gap-2 rounded-full bg-[#1c1410] px-4 py-2.5 text-white shadow-xl" style={{ animationDelay: "0.7s" }}>
              <Truck className="h-4 w-4 text-amber-400" />
              <span className="text-[12px] font-black">توصيل {formatPrice(settings.shippingFee)} لكل الأردن</span>
            </div>
          </div>
        </div>
      </div>

      {/* Trust strip */}
      <div className="relative border-y border-amber-100 bg-white/70 backdrop-blur">
        <div className="mx-auto grid max-w-7xl grid-cols-2 gap-2 px-4 py-4 lg:grid-cols-4">
          {[
            { i: Truck, t: "توصيل لكل الأردن", d: `${formatPrice(settings.shippingFee)} رسوم ثابتة` },
            { i: Banknote, t: "الدفع عند الاستلام", d: "بكل سهولة وأمان" },
            { i: LayoutGrid, t: "تشكيلة متنوعة", d: "عسل ومنتجات نحل" },
            { i: MousePointerClick, t: "طلب سهل", d: "خطوات بسيطة وواضحة" },
          ].map((f) => (
            <div key={f.t} className="flex items-center gap-3 rounded-2xl px-3 py-2 transition hover:bg-amber-50">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-400 to-orange-500 text-white shadow-md shadow-amber-200">
                <f.i className="h-5 w-5" />
              </span>
              <div>
                <p className="text-[14px] font-black text-stone-800">{f.t}</p>
                <p className="text-[12px] font-medium text-stone-500">{f.d}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function Categories() {
  const { go, setShopCategory, categories, products } = useStore();
  return (
    <section className="mx-auto max-w-7xl px-4 py-16">
      <SectionHead kicker="ماذا نقدم؟" title="أربعة أقسام في مكان واحد" desc="اختر القسم الذي يناسبك واستكشف المنتجات المتاحة بكل وضوح." />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {categories.map((c, i) => {
          const Icon = CAT_ICONS[c.icon] || Hexagon;
          const count = products.filter((p) => p.category === c.id).length;
          return (
            <button
              key={c.id}
              onClick={() => { setShopCategory(c.id); go("shop"); }}
              className="reveal group relative overflow-hidden rounded-3xl border border-amber-100 bg-white p-6 text-right shadow-sm transition-all hover:-translate-y-1.5 hover:shadow-2xl hover:shadow-amber-100"
              style={{ transitionDelay: `${i * 60}ms` }}
            >
              <div className={`absolute -left-8 -top-8 h-28 w-28 rounded-full bg-gradient-to-br ${c.bg} opacity-10 transition group-hover:scale-150`} />
              <span className={`inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br ${c.bg} text-white shadow-lg`}>
                <Icon className="h-7 w-7" />
              </span>
              <h3 className="font-display mt-4 text-xl font-black text-stone-900">{c.name}</h3>
              <p className="mt-1.5 min-h-12 text-[13px] leading-6 text-stone-500">{c.desc}</p>
              <span className="mt-4 flex items-center justify-between border-t border-dashed border-amber-100 pt-3">
                <span className="rounded-full bg-amber-50 px-3 py-1 text-[11px] font-black text-amber-700">{countProductsAr(count)}</span>
                <span className="flex items-center gap-1 text-[13px] font-black text-stone-700 transition group-hover:gap-2.5 group-hover:text-amber-600">
                  استكشف القسم <ArrowLeft className="h-4 w-4" />
                </span>
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}

function Featured() {
  const { go, setShopCategory, products, categories } = useStore();
  const [tab, setTab] = useState("all");
  const list = (tab === "all" ? products.filter((p) => p.featured) : products.filter((p) => p.category === tab)).slice(0, 8);
  return (
    <section className="bg-gradient-to-b from-amber-50/60 to-white py-16">
      <div className="mx-auto max-w-7xl px-4">
        <SectionHead kicker="الأكثر طلباً" title="منتجات مختارة بعناية" desc="تشكيلة من أفضل منتجاتنا مبيعاً وتقييماً من زبائننا في كل الأردن." />
        <div className="reveal mb-8 flex flex-wrap items-center justify-center gap-2">
          {[{ id: "all", name: "المميزة" }, ...categories].map((c) => (
            <button
              key={c.id}
              onClick={() => setTab(c.id)}
              className={`rounded-full px-5 py-2.5 text-sm font-black transition-all ${
                tab === c.id ? "bg-[#1c1410] text-white shadow-lg" : "bg-white text-stone-600 ring-1 ring-amber-100 hover:ring-amber-300"
              }`}
            >
              {c.id === "all" ? "المميزة" : c.name}
            </button>
          ))}
        </div>
        <div key={tab} className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {list.map((p, i) => (
            <div key={p.id} className="anim-fade-up" style={{ animationDelay: `${i * 70}ms` }}>
              <ProductCard product={p} />
            </div>
          ))}
        </div>
        <div className="mt-10 text-center">
          <button
            onClick={() => { setShopCategory("all"); go("shop"); }}
            className="inline-flex items-center gap-2 rounded-2xl border-2 border-stone-900 bg-white px-8 py-3.5 text-[15px] font-black text-stone-900 transition hover:bg-stone-900 hover:text-white"
          >
            عرض كل المنتجات ({products.length})
            <ChevronLeft className="h-5 w-5" />
          </button>
        </div>
      </div>
    </section>
  );
}

function Story() {
  const { go } = useStore();
  return (
    <section className="honeycomb-bg-dark relative overflow-hidden bg-[#1c1410] py-20">
      <div className="pointer-events-none absolute -right-24 top-0 h-96 w-96 rounded-full bg-amber-500/10 blur-3xl" />
      <Bee className="pointer-events-none absolute right-[10%] top-10 w-10 opacity-30" />
      <div className="mx-auto grid max-w-7xl items-center gap-12 px-4 lg:grid-cols-2">
        <div className="reveal relative order-2 lg:order-1">
          <div className="grid grid-cols-2 gap-4">
            <img src="/images/437A0415-professional.jpg" alt="عسل بشمعه" loading="lazy" className="mt-8 aspect-[3/4] w-full rounded-3xl object-cover shadow-2xl" />
            <img src="/images/apiary-beekeeping.jpg" alt="مناحل صفو الصافيات" loading="lazy" className="aspect-[3/4] w-full rounded-3xl object-cover shadow-2xl" />
          </div>
          <div className="absolute -bottom-5 right-1/2 flex translate-x-1/2 items-center gap-3 whitespace-nowrap rounded-2xl bg-amber-500 px-6 py-3.5 text-white shadow-2xl">
            <Award className="h-8 w-8" />
            <div className="text-right">
              <p className="font-display text-xl font-black leading-none">منذ 2018</p>
              <p className="mt-1 text-[12px] font-bold opacity-90">خبرة وثقة تمتد لسنوات</p>
            </div>
          </div>
        </div>
        <div className="reveal order-1 lg:order-2">
          <span className="inline-flex items-center gap-2 rounded-full bg-amber-500/15 px-4 py-1.5 text-[13px] font-black text-amber-300">
            قصتنا
          </span>
          <h2 className="font-display mt-3 text-3xl font-black leading-snug text-white sm:text-4xl">
            نمو طبيعي مبني على الثقة
          </h2>
          <p className="mt-4 leading-8 text-stone-300">
            من البداية، كان التركيز على تقديم منتجات يثق بها العميل ويعود لطلبها مرة أخرى.
            ومع توسّع المشروع توسعت التشكيلة لتشمل أنواعاً متعددة من العسل ومنتجات النحل
            ومنتجات غذائية ومنتجات للعناية الشخصية.
          </p>
          <div className="mt-6 space-y-3">
            {[
              { i: LayoutGrid, t: "تنوع واضح", d: "أحجام وخيارات مختلفة تساعدك على اختيار ما يناسب احتياجك." },
              { i: MousePointerClick, t: "طلب أسهل", d: "استعرض المنتجات واختر الحجم وأتمم الطلب إلكترونياً بسهولة." },
              { i: Truck, t: "وصول لكل الأردن", d: "التوصيل متاح لجميع المحافظات برسوم ثابتة قدرها 3 دنانير." },
            ].map((f) => (
              <div key={f.t} className="flex items-start gap-3 rounded-2xl bg-white/5 p-4 ring-1 ring-white/10 backdrop-blur transition hover:bg-white/10">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-amber-500 text-white">
                  <f.i className="h-5 w-5" />
                </span>
                <div>
                  <p className="font-black text-white">{f.t}</p>
                  <p className="mt-0.5 text-sm text-stone-400">{f.d}</p>
                </div>
              </div>
            ))}
          </div>
          <button
            onClick={() => go("about")}
            className="mt-7 inline-flex items-center gap-2 rounded-2xl bg-amber-500 px-7 py-3.5 text-[15px] font-black text-white shadow-xl shadow-amber-900/40 transition hover:bg-amber-400"
          >
            اقرأ قصتنا كاملة <ChevronLeft className="h-5 w-5" />
          </button>
        </div>
      </div>
    </section>
  );
}

function Steps() {
  const { settings } = useStore();
  return (
    <section className="mx-auto max-w-7xl px-4 py-16">
      <SectionHead kicker="كيف تطلب؟" title="3 خطوات فقط ويوصلك طلبك" desc="صممنا تجربة الطلب لتكون بسيطة وواضحة من أول زيارة." />
      <div className="relative grid gap-5 md:grid-cols-3">
        <div className="absolute right-[16%] left-[16%] top-12 hidden border-t-2 border-dashed border-amber-200 md:block" />
        {[
          { n: "01", i: ShoppingBag, t: "اختر المنتج", d: "تصفح المتجر وحدد المنتج والحجم المناسب لك." },
          { n: "02", i: Banknote, t: "سجّل وأكّد طلبك", d: "أكّد بريدك بالكود المؤقت، أدخل عنوانك، واختر عند الاستلام أو CliQ — ويصلنا طلبك فوراً." },
          { n: "03", i: Truck, t: "استلم وتابع عبر الإيميل", d: `تصلك تحديثات طلبك عبر البريد الإلكتروني حتى يصلك برسوم ثابتة ${formatPrice(settings.shippingFee)}.` },
        ].map((s) => (
          <div key={s.n} className="reveal relative rounded-3xl border border-amber-100 bg-white p-7 text-center shadow-sm transition hover:shadow-xl hover:shadow-amber-100">
            <span className="font-display absolute left-5 top-4 text-5xl font-black text-amber-100">{s.n}</span>
            <span className="relative mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-400 to-orange-500 text-white shadow-lg shadow-amber-200">
              <s.i className="h-8 w-8" />
            </span>
            <h3 className="font-display mt-4 text-xl font-black text-stone-900">{s.t}</h3>
            <p className="mt-2 text-[14px] leading-7 text-stone-500">{s.d}</p>
          </div>
        ))}
      </div>
    </section>
  );
}

function Values() {
  return (
    <section className="bg-gradient-to-b from-white to-amber-50/60 py-4 pb-16">
      <div className="mx-auto max-w-7xl px-4">
        <SectionHead kicker="ما الذي يهمنا؟" title="تجربة واضحة من المنتج حتى الاستلام" />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { i: BadgeCheck, t: "وضوح المنتج", d: "اسم المنتج، الحجم، السعر، والصور واضحة قبل الطلب." },
            { i: LayoutGrid, t: "تنوع الاختيار", d: "خيارات متعددة تناسب احتياجات مختلفة." },
            { i: MousePointerClick, t: "سهولة الطلب", d: "اختيار المنتج وإضافته للسلة بخطوات بسيطة." },
            { i: HeartHandshake, t: "خدمة محلية", d: "تواصل مباشر وتوصيل لجميع أنحاء الأردن." },
          ].map((v) => (
            <div key={v.t} className="reveal rounded-3xl bg-white p-6 text-center shadow-sm ring-1 ring-amber-100 transition hover:-translate-y-1 hover:shadow-lg">
              <span className="mx-auto flex h-13 w-13 items-center justify-center rounded-full bg-amber-100 p-3.5 text-amber-600">
                <v.i className="h-6 w-6" />
              </span>
              <h3 className="font-display mt-3 font-black text-stone-900">{v.t}</h3>
              <p className="mt-1.5 text-[13px] leading-6 text-stone-500">{v.d}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function Reviews() {
  const [idx, setIdx] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setIdx((i) => (i + 1) % TESTIMONIALS.length), 5000);
    return () => clearInterval(t);
  }, []);
  return (
    <section className="mx-auto max-w-7xl px-4 py-8 pb-16">
      <SectionHead kicker="آراء العملاء" title="ماذا قال زبائننا؟" desc="ثقة عملائنا هي سر استمرارنا منذ 2018." />
      <div className="reveal relative mx-auto max-w-3xl overflow-hidden rounded-3xl border border-amber-100 bg-white p-8 shadow-xl shadow-amber-100/50 sm:p-10">
        <Quote className="absolute left-6 top-6 h-16 w-16 text-amber-100" />
        <div key={idx} className="anim-fade-up text-center">
          <Stars rating={TESTIMONIALS[idx].rating} size={20} />
          <p className="font-display mx-auto mt-4 max-w-xl text-xl font-bold leading-9 text-stone-800 sm:text-2xl">
            "{TESTIMONIALS[idx].text}"
          </p>
          <div className="mt-6 flex items-center justify-center gap-3">
            <span className="flex h-12 w-12 items-center justify-center rounded-full bg-gradient-to-br from-amber-400 to-orange-500 text-lg font-black text-white">
              {TESTIMONIALS[idx].name[0]}
            </span>
            <div className="text-right">
              <p className="font-black text-stone-800">{TESTIMONIALS[idx].name} <span className="font-medium text-stone-400">• {TESTIMONIALS[idx].area}</span></p>
              <p className="text-[12px] font-bold text-amber-600">اشترى: {TESTIMONIALS[idx].product}</p>
            </div>
          </div>
        </div>
        <div className="mt-7 flex items-center justify-center gap-2">
          {TESTIMONIALS.map((_, i) => (
            <button
              key={i}
              onClick={() => setIdx(i)}
              className={`h-2.5 rounded-full transition-all ${i === idx ? "w-8 bg-amber-500" : "w-2.5 bg-amber-200 hover:bg-amber-300"}`}
              aria-label={`رأي ${i + 1}`}
            />
          ))}
        </div>
      </div>

      <div className="mt-8 grid gap-4 sm:grid-cols-3">
        {[
          { i: Leaf, t: "طبيعي 100%", d: "بدون إضافات صناعية" },
          { i: Star, t: "4.8 من 5", d: "متوسط تقييمات العملاء" },
          { i: BadgeCheck, t: "+2000", d: "زبون سعيد في الأردن" },
        ].map((s) => (
          <div key={s.t} className="reveal flex items-center justify-center gap-3 rounded-2xl bg-[#1c1410] px-4 py-4 text-white">
            <s.i className="h-6 w-6 text-amber-400" />
            <p className="font-display text-lg font-black">{s.t}</p>
            <p className="text-[13px] text-stone-400">{s.d}</p>
          </div>
        ))}
      </div>
    </section>
  );
}

function FaqTeaser() {
  const { go, settings } = useStore();
  const [open, setOpen] = useState(0);
  const faqs = buildFaqs(settings);
  return (
    <section className="bg-amber-50/60 py-16">
      <div className="mx-auto max-w-3xl px-4">
        <SectionHead kicker="الأسئلة الشائعة" title="عندك سؤال؟" desc="إجابات سريعة عن أكثر ما يسألنا عنه زبائننا." />
        <div className="space-y-3">
          {faqs.slice(0, 5).map((f, i) => (
            <div key={f.q} className={`reveal overflow-hidden rounded-2xl border bg-white transition ${open === i ? "border-amber-300 shadow-lg shadow-amber-100" : "border-amber-100"}`}>
              <button onClick={() => setOpen(open === i ? -1 : i)} className="flex w-full items-center justify-between gap-3 p-5 text-right">
                <span className="font-black text-stone-800">{f.q}</span>
                <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full transition ${open === i ? "rotate-45 bg-amber-500 text-white" : "bg-amber-100 text-amber-700"}`}>
                  <Check className="h-4 w-4 rotate-45" />
                </span>
              </button>
              {open === i && <p className="anim-fade-up px-5 pb-5 leading-7 text-stone-600">{f.a}</p>}
            </div>
          ))}
        </div>
        <div className="mt-6 text-center">
          <button onClick={() => go("contact")} className="text-sm font-black text-amber-700 underline-offset-4 hover:underline">
            عندك سؤال ثاني؟ تواصل معنا ←
          </button>
        </div>
      </div>
    </section>
  );
}

function Cta() {
  const { go, settings } = useStore();
  return (
    <section className="mx-auto max-w-7xl px-4 py-16">
      <div className="reveal honeycomb-bg-dark relative overflow-hidden rounded-[2rem] bg-gradient-to-l from-[#1c1410] via-[#3a2a1c] to-[#1c1410] p-8 text-center shadow-2xl sm:p-14">
        <div className="pointer-events-none absolute -top-20 right-1/4 h-64 w-64 rounded-full bg-amber-500/20 blur-3xl" />
        <Bee className="animate-float pointer-events-none absolute left-8 top-8 w-12 opacity-40" />
        <Bee className="animate-float-slow pointer-events-none absolute bottom-8 right-8 w-9 opacity-30" />
        <h2 className="font-display relative text-3xl font-black text-white sm:text-4xl">جاهز تختار منتجك؟</h2>
        <p className="relative mx-auto mt-3 max-w-xl leading-7 text-stone-300">
          استكشف منتجات صفو الصافيات أو تواصل معنا إذا كنت تحتاج مساعدة في الاختيار.
        </p>
        <div className="relative mt-7 flex flex-wrap items-center justify-center gap-3">
          <button
            onClick={() => go("shop")}
            className="flex items-center gap-2 rounded-2xl bg-amber-500 px-8 py-4 text-[16px] font-black text-white shadow-xl shadow-amber-900/50 transition hover:bg-amber-400"
          >
            <ShoppingBag className="h-5 w-5" /> تسوق الآن
          </button>
          <button
            onClick={() => go("contact")}
            className="flex items-center gap-2 rounded-2xl border-2 border-white/25 bg-white/10 px-8 py-4 text-[16px] font-black text-white shadow-xl transition hover:bg-white/20"
          >
            <Phone className="h-5 w-5" /> تواصل معنا
          </button>
          {settings.showWhatsappFloat && (
            <a
              href={`https://wa.me/${settings.whatsapp}`}
              target="_blank"
              rel="noreferrer"
              className="flex items-center gap-2 rounded-2xl bg-emerald-500 px-8 py-4 text-[16px] font-black text-white shadow-xl transition hover:bg-emerald-400"
            >
              <Phone className="h-5 w-5" /> استفسار سريع واتساب
            </a>
          )}
        </div>
      </div>
    </section>
  );
}

export default function Home() {
  const { products, categories } = useStore();
  const ref = useReveal(products.length + categories.length);
  return (
    <div ref={ref}>
      <Hero />
      <Categories />
      <Featured />
      <Story />
      <Steps />
      <Values />
      <Reviews />
      <FaqTeaser />
      <Cta />
    </div>
  );
}
