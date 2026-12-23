import { useEffect, useRef } from "react";
import {
  ShoppingBag, Phone, Check, Hexagon, Apple, Heart, Sparkles,
  ArrowLeft, BadgeCheck, LayoutGrid, MousePointerClick, HeartHandshake, Truck,
} from "lucide-react";
import { countProductsAr, formatPrice } from "../data/products";
import { useStore } from "../store/StoreContext";
import { SectionHead } from "../components/layout";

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

const CAT_ICONS: Record<string, typeof Hexagon> = {
  hexagon: Hexagon,
  apple: Apple,
  heart: Heart,
  sparkles: Sparkles,
};

export default function About() {
  const { go, setShopCategory, products, categories, settings } = useStore();
  const ref = useReveal(products.length + categories.length);

  return (
    <div ref={ref}>
      {/* Hero */}
      <div className="honeycomb-bg relative overflow-hidden bg-gradient-to-b from-amber-50 to-[#fffdf7] pb-14 pt-12">
        <div className="mx-auto grid max-w-7xl items-center gap-10 px-4 lg:grid-cols-2">
          <div className="anim-fade-up">
            <span className="inline-flex items-center gap-2 rounded-full border border-amber-200 bg-white px-4 py-1.5 text-[13px] font-black text-amber-700 shadow-sm">
              منذ 2018 • عمّان، الأردن
            </span>
            <h1 className="font-display mt-4 text-4xl font-black leading-snug text-stone-900 sm:text-5xl">
              من خلية واحدة بدأت الحكاية
            </h1>
            <p className="mt-4 leading-8 text-stone-600">
              بدأت صفو الصافيات من خلية نحل واحدة، ثم تطورت خطوة بخطوة إلى تشكيلة واسعة
              من العسل ومنتجات النحل والمنتجات الغذائية والعناية الشخصية.
            </p>
            <p className="mt-3 leading-8 text-stone-600">
              نحن نؤمن أن الثقة تبدأ من الوضوح: منتج معروف، حجم وسعر واضحان، تجربة طلب سهلة،
              وخدمة تصل إلى جميع أنحاء الأردن.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <button
                onClick={() => { setShopCategory("all"); go("shop"); }}
                className="flex items-center gap-2 rounded-2xl bg-[#1c1410] px-7 py-3.5 text-[15px] font-black text-white shadow-xl transition hover:bg-amber-500"
              >
                <ShoppingBag className="h-5 w-5" /> تسوق منتجاتنا
              </button>
              <button
                onClick={() => go("contact")}
                className="rounded-2xl border-2 border-stone-200 bg-white px-7 py-3.5 text-[15px] font-black text-stone-700 transition hover:border-amber-400 hover:text-amber-700"
              >
                تواصل معنا
              </button>
            </div>
          </div>
          <div className="anim-fade-up relative" style={{ animationDelay: "0.15s" }}>
            <img
              src="/images/437A0431-professional.jpg"
              alt="منتجات عسل ومناحل صفو الصافيات"
              className="mx-auto aspect-square w-full max-w-md rounded-[2rem] object-cover shadow-2xl ring-8 ring-amber-200/50"
            />
            <div className="absolute -bottom-5 right-1/2 flex translate-x-1/2 items-center gap-2 whitespace-nowrap rounded-2xl bg-[#1c1410] px-6 py-3 text-white shadow-xl">
              <span className="font-display text-2xl font-black text-amber-400">2018</span>
              <span className="text-[13px] font-bold text-stone-300">بداية صفو الصافيات</span>
            </div>
          </div>
        </div>

        {/* Stats */}
        <div className="mx-auto mt-12 grid max-w-5xl grid-cols-2 gap-3 px-4 lg:grid-cols-4">
          {[
            { n: "2018", l: "عام الانطلاق" },
            { n: `${products.length}`, l: "منتجاً متاحاً حالياً" },
            { n: "4", l: "أقسام رئيسية للمنتجات" },
            { n: "كل الأردن", l: "نطاق التوصيل" },
          ].map((s) => (
            <div key={s.l} className="rounded-2xl border border-amber-100 bg-white px-4 py-5 text-center shadow-sm">
              <p className="font-display text-2xl font-black text-amber-600 sm:text-3xl">{s.n}</p>
              <p className="mt-1 text-[12px] font-bold text-stone-500">{s.l}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Story */}
      <div className="mx-auto grid max-w-7xl items-center gap-10 px-4 py-16 lg:grid-cols-2">
        <div className="reveal relative">
          <img
            src="/images/437A0415-professional.jpg"
            alt="عسل بشمعه من صفو الصافيات"
            className="aspect-[4/3] w-full rounded-[2rem] object-cover shadow-xl"
          />
          <img
            src="/images/bees-on-comb.jpg"
            alt="النحل على الخلية"
            className="absolute -bottom-6 -left-2 w-40 rotate-[-4deg] rounded-2xl border-4 border-white object-cover shadow-xl sm:w-52"
          />
        </div>
        <div className="reveal">
          <span className="inline-flex items-center gap-2 rounded-full bg-amber-100 px-4 py-1.5 text-[13px] font-black text-amber-700">قصتنا</span>
          <h2 className="font-display mt-3 text-3xl font-black text-stone-900 sm:text-4xl">نمو طبيعي مبني على الثقة</h2>
          <p className="mt-4 leading-8 text-stone-600">
            من البداية، كان التركيز على تقديم منتجات يثق بها العميل ويعود لطلبها مرة أخرى.
            ومع توسّع المشروع توسعت التشكيلة لتشمل أنواعاً متعددة من العسل ومنتجات النحل
            ومنتجات غذائية ومنتجات للعناية الشخصية.
          </p>
          <div className="mt-6 grid gap-3 sm:grid-cols-3">
            {[
              { t: "تنوع واضح", d: "أحجام وخيارات تناسب احتياجك." },
              { t: "طلب أسهل", d: "استعرض واختر وأتمم طلبك إلكترونياً." },
              { t: "وصول لكل الأردن", d: "توصيل لكل المحافظات بـ 3 دنانير." },
            ].map((f) => (
              <div key={f.t} className="rounded-2xl bg-amber-50 p-4 ring-1 ring-amber-100">
                <span className="flex h-9 w-9 items-center justify-center rounded-full bg-emerald-500 text-white">
                  <Check className="h-5 w-5" />
                </span>
                <p className="mt-2.5 font-black text-stone-800">{f.t}</p>
                <p className="mt-1 text-[12px] leading-6 text-stone-500">{f.d}</p>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Timeline */}
      <div className="bg-[#1c1410] py-16 honeycomb-bg-dark">
        <div className="mx-auto max-w-5xl px-4">
          <SectionHead dark kicker="رحلتنا" title="محطات في حكاية الصافيات" />
          <div className="relative space-y-6 before:absolute before:bottom-4 before:right-[27px] before:top-4 before:w-0.5 before:bg-amber-500/30">
            {[
              { y: "2018", t: "البداية: خلية واحدة", d: "انطلقت صفو الصافيات من خلية نحل واحدة بشغف كبير بالعسل الطبيعي ومنتجات النحل." },
              { y: "2020", t: "التوسع في أنواع العسل", d: "أضفنا أنواعاً متعددة: الجبلي، السدر، الحمضيات، الكريمي، وأنواع موسمية مميزة." },
              { y: "2022", t: "منتجات النحل والعناية", d: "دخلنا عالم العناية الشخصية: الصابون الطبيعي، الزيوت، والكريمات بمكونات النحل." },
              { y: "2024", t: "توصيل لكل الأردن", d: "طورنا منظومة الطلب والتوصيل لتصل منتجاتنا لجميع المحافظات بسرعة وموثوقية." },
              { y: "اليوم", t: `${products.length}+ منتجاً وثقة آلاف الزبائن`, d: "نواصل النمو بنفس المبدأ: منتج واضح، سعر عادل، وخدمة تليق بثقتكم." },
            ].map((m) => (
              <div key={m.y} className="reveal relative flex gap-5">
                <span className="z-10 flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-amber-500 text-center font-display text-[13px] font-black leading-tight text-white shadow-lg shadow-amber-900/50">
                  {m.y}
                </span>
                <div className="flex-1 rounded-2xl bg-white/5 p-5 ring-1 ring-white/10">
                  <p className="font-black text-white">{m.t}</p>
                  <p className="mt-1 text-sm leading-7 text-stone-400">{m.d}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Categories */}
      <div className="mx-auto max-w-7xl px-4 py-16">
        <SectionHead kicker="ماذا نقدم؟" title="أقسام رئيسية في مكان واحد" desc="اختر القسم الذي يناسبك واستكشف المنتجات المتاحة بكل وضوح." />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {categories.map((c) => {
            const Icon = CAT_ICONS[c.icon] || Hexagon;
            const count = products.filter((p) => p.category === c.id).length;
            return (
              <button
                key={c.id}
                onClick={() => { setShopCategory(c.id); go("shop"); }}
                className="reveal group rounded-3xl border border-amber-100 bg-white p-6 text-right shadow-sm transition hover:-translate-y-1 hover:shadow-xl"
              >
                <span className={`inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br ${c.bg} text-white shadow-lg`}>
                  <Icon className="h-7 w-7" />
                </span>
                <h3 className="font-display mt-4 text-xl font-black text-stone-900">{c.name}</h3>
                <p className="mt-1.5 min-h-12 text-[13px] leading-6 text-stone-500">{c.desc}</p>
                <span className="mt-4 flex items-center justify-between border-t border-dashed border-amber-100 pt-3">
                  <span className="rounded-full bg-amber-50 px-3 py-1 text-[11px] font-black text-amber-700">{countProductsAr(count)}</span>
                  <span className="flex items-center gap-1 text-[13px] font-black text-stone-700 group-hover:text-amber-600">
                    استكشف القسم <ArrowLeft className="h-4 w-4" />
                  </span>
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Values */}
      <div className="bg-amber-50/60 py-16">
        <div className="mx-auto max-w-7xl px-4">
          <SectionHead kicker="ما الذي يهمنا؟" title="تجربة واضحة من المنتج حتى الاستلام" />
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              { i: BadgeCheck, t: "وضوح المنتج", d: "اسم المنتج، الحجم، السعر، والصور واضحة قبل الطلب." },
              { i: LayoutGrid, t: "تنوع الاختيار", d: "خيارات متعددة تناسب احتياجات مختلفة." },
              { i: MousePointerClick, t: "سهولة الطلب", d: "إضافة للسلة وإتمام الطلب بخطوات بسيطة." },
              { i: HeartHandshake, t: "خدمة محلية", d: "تواصل مباشر وتوصيل لجميع أنحاء الأردن." },
            ].map((v) => (
              <div key={v.t} className="reveal rounded-3xl bg-white p-6 shadow-sm ring-1 ring-amber-100">
                <v.i className="h-8 w-8 text-amber-500" />
                <h3 className="font-display mt-3 font-black text-stone-900">{v.t}</h3>
                <p className="mt-1.5 text-[13px] leading-6 text-stone-500">{v.d}</p>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* CTA */}
      <div className="mx-auto max-w-7xl px-4 py-16 text-center">
        <h2 className="font-display reveal text-3xl font-black text-stone-900">جاهز تختار منتجك؟</h2>
        <p className="reveal mx-auto mt-2 max-w-xl text-stone-500">استكشف منتجات صفو الصافيات أو تواصل معنا إذا كنت تحتاج مساعدة في الاختيار.</p>
        <div className="reveal mt-6 flex flex-wrap justify-center gap-3">
          <button onClick={() => go("shop")} className="flex items-center gap-2 rounded-2xl bg-[#1c1410] px-8 py-4 text-[15px] font-black text-white shadow-xl transition hover:bg-amber-500">
            <ShoppingBag className="h-5 w-5" /> تسوق الآن
          </button>
          {settings.showWhatsappFloat && (
            <a href={`https://wa.me/${settings.whatsapp}`} target="_blank" rel="noreferrer" className="flex items-center gap-2 rounded-2xl bg-emerald-500 px-8 py-4 text-[15px] font-black text-white shadow-xl transition hover:bg-emerald-600">
              <Phone className="h-5 w-5" /> واتساب للاستفسار
            </a>
          )}
        </div>
        <p className="reveal mt-6 flex items-center justify-center gap-2 text-[13px] font-bold text-stone-400">
          <Truck className="h-4 w-4 text-amber-500" />
          توصيل لجميع المحافظات برسوم ثابتة {formatPrice(settings.shippingFee)}
        </p>
      </div>
    </div>
  );
}
