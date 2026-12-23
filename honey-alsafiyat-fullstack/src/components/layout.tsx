import { useEffect, useState } from "react";
import {
  ShoppingBag, Heart, Menu, X, Phone, Mail, MapPin, Truck, ShieldCheck,
  ChevronLeft, Search, Home, Store as StoreIcon, Users, MessageCircle,
  CheckCircle2, ArrowUp, BadgeCheck, CreditCard, Banknote, User as UserIcon,
  LayoutDashboard, LogIn, LogOut, AlertCircle, Info,
} from "lucide-react";
import { useStore, type Page } from "../store/StoreContext";

export function Logo({ dark = false }: { dark?: boolean }) {
  return (
    <div className="flex items-center gap-3">
      <div className="relative">
        <svg viewBox="0 0 100 100" className="h-11 w-11 drop-shadow-lg">
          <polygon points="50,3 90,26 90,74 50,97 10,74 10,26" fill="#f59e0b" stroke="#b45309" strokeWidth="3" />
          <polygon points="50,12 82,30 82,70 50,88 18,70 18,30" fill="none" stroke="#fff7ed" strokeWidth="2" opacity="0.6" />
          <ellipse cx="50" cy="57" rx="14" ry="19" fill="#1c1410" />
          <path d="M39 51 L50 51 M39 58 L50 58 M39 65 L50 65" stroke="#fbbf24" strokeWidth="3.5" strokeLinecap="round" />
          <ellipse cx="42" cy="35" rx="7" ry="10" fill="#ffffff" opacity="0.9" transform="rotate(-18 42 35)" />
          <ellipse cx="58" cy="35" rx="7" ry="10" fill="#ffffff" opacity="0.9" transform="rotate(18 58 35)" />
        </svg>
        <span className="absolute -top-1 -left-1 flex h-4 w-4">
          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-amber-400 opacity-60"></span>
          <span className="relative inline-flex h-4 w-4 items-center justify-center rounded-full bg-amber-500 text-[8px] font-black text-white">✓</span>
        </span>
      </div>
      <div className="leading-tight text-right">
        <div className={`font-display text-lg font-black ${dark ? "text-white" : "text-stone-900"}`}>
          صفو <span className="text-amber-500">الصافيات</span>
        </div>
        <div className={`text-[11px] font-medium ${dark ? "text-amber-200/80" : "text-stone-500"}`}>
          عسل ومناحل • منذ 2018
        </div>
      </div>
    </div>
  );
}

const NAV: { id: Page; label: string; icon: typeof Home }[] = [
  { id: "home", label: "الرئيسية", icon: Home },
  { id: "shop", label: "المتجر", icon: StoreIcon },
  { id: "about", label: "من نحن", icon: Users },
  { id: "contact", label: "تواصل معنا", icon: MessageCircle },
];

export function Header() {
  const { page, go, cartCount, setCartOpen, wishlist, setShopSearch, shopSearch, settings, user, logout } = useStore();
  const [scrolled, setScrolled] = useState(false);
  const [menu, setMenu] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);

  useEffect(() => {
    const fn = () => setScrolled(window.scrollY > 24);
    window.addEventListener("scroll", fn);
    return () => window.removeEventListener("scroll", fn);
  }, []);

  return (
    <>
      {settings.announcement && (
        <div className="bg-[#1c1410] text-center text-[13px] font-bold text-amber-300">
          <div className="mx-auto flex max-w-7xl items-center justify-center gap-2 overflow-hidden px-4 py-2">
            <Truck className="h-4 w-4 shrink-0" />
            <p className="truncate">{settings.announcement}</p>
          </div>
        </div>
      )}

      <header className={`sticky top-0 z-40 transition-all duration-300 ${scrolled ? "bg-white/95 shadow-lg shadow-amber-100/60 backdrop-blur-xl" : "bg-white/85 backdrop-blur-md"}`}>
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-2 px-4 py-3">
          <button onClick={() => go("home")} aria-label="الرئيسية">
            <Logo />
          </button>

          <nav className="hidden items-center gap-1 lg:flex">
            {NAV.map((n) => (
              <button
                key={n.id}
                onClick={() => go(n.id)}
                className={`relative rounded-full px-4 py-2 text-[15px] font-bold transition-all ${
                  page === n.id || (page === "checkout" && n.id === "shop") || (page === "success" && n.id === "shop")
                    ? "bg-amber-500 text-white shadow-md shadow-amber-200"
                    : "text-stone-700 hover:bg-amber-50 hover:text-amber-700"
                }`}
              >
                {n.label}
              </button>
            ))}
          </nav>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setSearchOpen((v) => !v)}
              className="flex h-10 w-10 items-center justify-center rounded-full bg-amber-50 text-stone-700 transition hover:bg-amber-100"
              aria-label="بحث"
            >
              <Search className="h-5 w-5" />
            </button>
            <button
              onClick={() => go("wishlist")}
              className={`relative flex h-10 w-10 items-center justify-center rounded-full transition ${page === "wishlist" ? "bg-rose-500 text-white" : "bg-amber-50 text-stone-700 hover:bg-amber-100"}`}
              aria-label="المفضلة"
            >
              <Heart className="h-5 w-5" />
              {wishlist.length > 0 && (
                <span className="absolute -top-1 -left-1 flex h-5 w-5 items-center justify-center rounded-full bg-rose-500 text-[10px] font-black text-white ring-2 ring-white">
                  {wishlist.length}
                </span>
              )}
            </button>

            {user ? (
              user.role === "admin" ? (
                <button
                  onClick={() => go("admin")}
                  className="hidden h-10 items-center gap-1.5 rounded-full bg-amber-500 px-4 text-sm font-black text-white shadow transition hover:bg-amber-600 sm:flex"
                >
                  <LayoutDashboard className="h-4 w-4" />
                  لوحة الإدارة
                </button>
              ) : (
                <button
                  onClick={() => go("account")}
                  className={`hidden h-10 items-center gap-1.5 rounded-full px-3.5 text-sm font-black transition sm:flex ${
                    page === "account"
                      ? "bg-amber-500 text-white shadow"
                      : "bg-amber-50 text-stone-800 ring-1 ring-amber-200 hover:bg-amber-100"
                  }`}
                >
                  <UserIcon className="h-4 w-4" />
                  <span className="max-w-[96px] truncate">{user.name.split(" ")[0]}</span>
                </button>
              )
            ) : (
              <button
                onClick={() => go("login")}
                className={`hidden h-10 items-center gap-1.5 rounded-full px-4 text-sm font-black transition sm:flex ${
                  page === "login" || page === "register"
                    ? "bg-amber-500 text-white shadow"
                    : "border border-amber-200 bg-white text-stone-800 hover:border-amber-400 hover:bg-amber-50"
                }`}
              >
                <LogIn className="h-4 w-4" />
                دخول
              </button>
            )}

            <button
              onClick={() => setCartOpen(true)}
              className="relative flex h-10 items-center gap-2 rounded-full bg-[#1c1410] px-4 text-sm font-bold text-white shadow-lg transition hover:bg-stone-800"
              aria-label="السلة"
            >
              <ShoppingBag className="h-5 w-5" />
              <span className="hidden sm:inline">السلة</span>
              {cartCount > 0 && (
                <span className="absolute -top-2 -left-2 flex h-6 min-w-6 items-center justify-center rounded-full bg-amber-500 px-1.5 text-xs font-black text-white ring-2 ring-white">
                  {cartCount}
                </span>
              )}
            </button>

            <button
              onClick={() => setMenu((v) => !v)}
              className="flex h-10 w-10 items-center justify-center rounded-full bg-amber-50 text-stone-700 lg:hidden"
              aria-label="القائمة"
            >
              {menu ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {searchOpen && (
          <div className="anim-pop border-t border-amber-100 bg-white/95 px-4 py-3 backdrop-blur-xl">
            <div className="mx-auto flex max-w-2xl items-center gap-2 rounded-2xl border-2 border-amber-200 bg-amber-50/50 px-4 py-2.5 focus-within:border-amber-500">
              <Search className="h-5 w-5 text-amber-600" />
              <input
                autoFocus
                value={shopSearch}
                onChange={(e) => { setShopSearch(e.target.value); if (page !== "shop") go("shop"); }}
                placeholder="ابحث عن عسل سدر، صابون، زيت ماجيك..."
                className="w-full bg-transparent text-[15px] font-medium outline-none placeholder:text-stone-400"
              />
              {shopSearch && (
                <button onClick={() => setShopSearch("")} className="text-stone-400 hover:text-stone-600">
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>
          </div>
        )}

        {menu && (
          <div className="anim-pop border-t border-amber-100 bg-white px-4 py-3 lg:hidden">
            <div className="grid gap-1">
              {NAV.map((n) => (
                <button
                  key={n.id}
                  onClick={() => { go(n.id); setMenu(false); }}
                  className={`flex items-center gap-3 rounded-xl px-4 py-3 text-[15px] font-bold ${page === n.id ? "bg-amber-500 text-white" : "text-stone-700 hover:bg-amber-50"}`}
                >
                  <n.icon className="h-5 w-5" />
                  {n.label}
                  <ChevronLeft className="mr-auto h-4 w-4 opacity-50" />
                </button>
              ))}
              {user ? (
                <>
                  <button
                    onClick={() => { go(user.role === "admin" ? "admin" : "account"); setMenu(false); }}
                    className="flex items-center gap-3 rounded-xl bg-amber-50 px-4 py-3 text-[15px] font-black text-amber-900"
                  >
                    {user.role === "admin" ? <LayoutDashboard className="h-5 w-5" /> : <UserIcon className="h-5 w-5" />}
                    {user.role === "admin" ? "لوحة الإدارة" : `حسابي وطلباتي (${user.name.split(" ")[0]})`}
                    <ChevronLeft className="mr-auto h-4 w-4 opacity-50" />
                  </button>
                  <button
                    onClick={() => { setMenu(false); logout(); }}
                    className="flex items-center gap-3 rounded-xl px-4 py-3 text-[15px] font-bold text-rose-600 hover:bg-rose-50"
                  >
                    <LogOut className="h-5 w-5" />
                    تسجيل الخروج
                  </button>
                </>
              ) : (
                <button
                  onClick={() => { go("login"); setMenu(false); }}
                  className="flex items-center gap-3 rounded-xl bg-[#1c1410] px-4 py-3 text-[15px] font-black text-white"
                >
                  <LogIn className="h-5 w-5 text-amber-400" />
                  تسجيل الدخول / حساب جديد
                  <ChevronLeft className="mr-auto h-4 w-4 opacity-50" />
                </button>
              )}
            </div>
          </div>
        )}
      </header>
    </>
  );
}

export function Footer() {
  const { go, setShopCategory, settings, user } = useStore();
  return (
    <footer className="honeycomb-bg-dark relative overflow-hidden bg-[#1c1410] text-stone-300">
      <div className="absolute inset-x-0 top-0 h-1.5 bg-gradient-to-l from-amber-600 via-amber-400 to-amber-600" />
      <div className="mx-auto grid max-w-7xl gap-10 px-4 py-14 md:grid-cols-2 lg:grid-cols-4">
        <div>
          <Logo dark />
          <p className="mt-4 text-sm leading-7 text-stone-400">
            من خلية واحدة بدأت الحكاية عام 2018، واليوم نقدم تشكيلة واسعة من العسل ومنتجات النحل والعناية الشخصية بجودة نثق بها.
          </p>
          <div className="mt-4 flex items-center gap-2 text-sm">
            <BadgeCheck className="h-5 w-5 text-amber-400" />
            <span className="font-bold text-amber-200">منتجات طبيعية مضمونة</span>
          </div>
        </div>

        <div>
          <h4 className="font-display text-lg font-black text-white">روابط سريعة</h4>
          <ul className="mt-4 space-y-2.5 text-[15px] font-medium">
            {[
              { l: "الرئيسية", p: "home" as Page },
              { l: "المتجر", p: "shop" as Page },
              { l: "من نحن", p: "about" as Page },
              { l: "تواصل معنا", p: "contact" as Page },
              { l: user ? (user.role === "admin" ? "لوحة الإدارة" : "حسابي وطلباتي") : "تسجيل الدخول", p: (user ? (user.role === "admin" ? "admin" : "account") : "login") as Page },
              ...(!user || user.role !== "admin" ? [{ l: "دخول الإدارة", p: "admin" as Page }] : []),
            ].map((x) => (
              <li key={x.l}>
                <button onClick={() => go(x.p)} className="transition hover:text-amber-400">
                  ← {x.l}
                </button>
              </li>
            ))}
          </ul>
        </div>

        <div>
          <h4 className="font-display text-lg font-black text-white">تسوق حسب القسم</h4>
          <ul className="mt-4 space-y-2.5 text-[15px] font-medium">
            {[
              { l: "العسل الطبيعي", c: "honey" },
              { l: "منتجات غذائية", c: "food" },
              { l: "تحسين الصحة", c: "health" },
              { l: "العناية الشخصية", c: "care" },
            ].map((x) => (
              <li key={x.c}>
                <button onClick={() => { setShopCategory(x.c); go("shop"); }} className="transition hover:text-amber-400">
                  ← {x.l}
                </button>
              </li>
            ))}
          </ul>
          <div className="mt-5 flex flex-wrap gap-2">
            <span className="flex items-center gap-1.5 rounded-lg bg-white/10 px-3 py-1.5 text-xs font-bold text-amber-200">
              <Banknote className="h-4 w-4" /> عند الاستلام
            </span>
            <span className="flex items-center gap-1.5 rounded-lg bg-white/10 px-3 py-1.5 text-xs font-bold text-amber-200">
              <CreditCard className="h-4 w-4" /> CliQ: <span dir="ltr">{settings.cliqNumber}</span>
            </span>
          </div>
        </div>

        <div>
          <h4 className="font-display text-lg font-black text-white">تواصل معنا</h4>
          <ul className="mt-4 space-y-3 text-[15px]">
            <li>
              <a href={`tel:+${settings.whatsapp}`} className="flex items-center gap-2.5 transition hover:text-amber-400">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-500/20 text-amber-400"><Phone className="h-4 w-4" /></span>
                <span dir="ltr" className="font-bold">{settings.phoneDisplay}</span>
              </a>
            </li>
            <li>
              <a href={`mailto:${settings.contactEmail}`} className="flex items-center gap-2.5 transition hover:text-amber-400">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-500/20 text-amber-400"><Mail className="h-4 w-4" /></span>
                <span className="text-sm font-medium" dir="ltr">{settings.contactEmail}</span>
              </a>
            </li>
            <li className="flex items-center gap-2.5">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-500/20 text-amber-400"><MapPin className="h-4 w-4" /></span>
              <span className="font-medium">عمّان، الأردن — توصيل لكل المحافظات</span>
            </li>
            <li className="flex items-center gap-2.5">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-500/20 text-amber-400"><Truck className="h-4 w-4" /></span>
              <span className="font-medium">التوصيل خلال 1-3 أيام عمل</span>
            </li>
          </ul>
        </div>
      </div>

      <div className="border-t border-white/10">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-2 px-4 py-5 text-center text-[13px] text-stone-500 sm:flex-row">
          <p>© 2026 {settings.storeName} — جميع الحقوق محفوظة</p>
          <p className="flex items-center gap-1.5">
            <ShieldCheck className="h-4 w-4 text-amber-500" />
            طلب مباشر عبر الموقع • تحديثات عبر البريد الإلكتروني
          </p>
        </div>
      </div>
    </footer>
  );
}

export function Floating() {
  const { settings } = useStore();
  const [showTop, setShowTop] = useState(false);
  useEffect(() => {
    const fn = () => setShowTop(window.scrollY > 600);
    window.addEventListener("scroll", fn);
    return () => window.removeEventListener("scroll", fn);
  }, []);

  return (
    <div className="no-print fixed bottom-5 left-5 z-40 flex flex-col gap-3">
      {showTop && (
        <button
          onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
          className="anim-pop flex h-12 w-12 items-center justify-center rounded-full bg-[#1c1410] text-white shadow-xl transition hover:bg-stone-800"
          aria-label="العودة للأعلى"
        >
          <ArrowUp className="h-5 w-5" />
        </button>
      )}
      {settings.showWhatsappFloat && (
        <a
          href={`https://wa.me/${settings.whatsapp}?text=${encodeURIComponent("مرحباً، عندي استفسار عام عن منتجات صفو الصافيات")}`}
          target="_blank"
          rel="noreferrer"
          className="group relative flex h-14 w-14 items-center justify-center rounded-full bg-emerald-500 text-white shadow-2xl shadow-emerald-200 transition hover:scale-105 hover:bg-emerald-600"
          aria-label="واتساب للاستفسارات"
        >
          <span className="absolute inset-0 animate-ping rounded-full bg-emerald-400 opacity-25" />
          <svg viewBox="0 0 24 24" fill="currentColor" className="relative h-7 w-7">
            <path d="M17.5 14.4c-.3-.15-1.76-.87-2.03-.97-.27-.1-.47-.15-.67.15-.2.3-.77.96-.94 1.16-.17.2-.35.22-.65.07-.3-.15-1.26-.46-2.4-1.48-.88-.79-1.48-1.76-1.65-2.06-.17-.3-.02-.46.13-.61.13-.13.3-.35.45-.52.15-.17.2-.3.3-.5.1-.2.05-.37-.02-.52-.08-.15-.67-1.62-.92-2.22-.24-.58-.49-.5-.67-.51h-.57c-.2 0-.52.07-.8.37-.27.3-1.04 1.02-1.04 2.5 0 1.47 1.07 2.9 1.22 3.1.15.2 2.1 3.2 5.1 4.49.71.3 1.27.49 1.7.63.72.23 1.37.2 1.88.12.57-.09 1.76-.72 2.01-1.42.25-.7.25-1.29.17-1.42-.07-.13-.27-.2-.57-.35M12.05 21.79h-.01a9.87 9.87 0 0 1-5.03-1.38l-.36-.21-3.74.98 1-3.65-.24-.37a9.86 9.86 0 0 1-1.51-5.26c0-5.45 4.44-9.88 9.9-9.88a9.83 9.83 0 0 1 6.99 2.9 9.82 9.82 0 0 1 2.9 7c0 5.45-4.45 9.87-9.9 9.87m8.42-18.29A11.82 11.82 0 0 0 12.05 0C5.5 0 .16 5.34.16 11.9c0 2.1.55 4.14 1.59 5.95L.06 24l6.3-1.65a11.9 11.9 0 0 0 5.68 1.45h.01c6.55 0 11.89-5.34 11.89-11.9 0-3.18-1.24-6.16-3.47-8.4" />
          </svg>
          <span className="pointer-events-none absolute right-full mr-3 hidden whitespace-nowrap rounded-xl bg-[#1c1410] px-3 py-2 text-xs font-bold text-white group-hover:block">
            واتساب للاستفسارات السريعة
          </span>
        </a>
      )}
    </div>
  );
}

export function Toasts() {
  const { toasts } = useStore();
  return (
    <div className="no-print pointer-events-none fixed bottom-24 left-1/2 z-[70] flex w-full max-w-sm -translate-x-1/2 flex-col gap-2 px-4 sm:left-auto sm:right-5 sm:translate-x-0">
      {toasts.map((t) => {
        const Icon = t.tone === "error" ? AlertCircle : t.tone === "info" ? Info : CheckCircle2;
        const iconCls = t.tone === "error" ? "text-rose-400" : t.tone === "info" ? "text-amber-400" : "text-emerald-400";
        return (
          <div key={t.id} className="anim-pop pointer-events-auto flex items-start gap-3 rounded-2xl bg-[#1c1410] p-4 text-white shadow-2xl ring-1 ring-amber-500/30">
            <Icon className={`h-6 w-6 shrink-0 ${iconCls}`} />
            <div>
              <p className="text-sm font-black">{t.title}</p>
              {t.desc && <p className="mt-0.5 text-[13px] text-stone-300">{t.desc}</p>}
            </div>
          </div>
        );
      })}
    </div>
  );
}

export function SectionHead({ kicker, title, desc, dark = false }: { kicker: string; title: string; desc?: string; dark?: boolean }) {
  return (
    <div className="reveal mx-auto mb-10 max-w-2xl text-center">
      <span className={`inline-flex items-center gap-2 rounded-full px-4 py-1.5 text-[13px] font-black ${dark ? "bg-amber-500/15 text-amber-300" : "bg-amber-100 text-amber-700"}`}>
        <span className="h-1.5 w-1.5 rounded-full bg-current" />
        {kicker}
        <span className="h-1.5 w-1.5 rounded-full bg-current" />
      </span>
      <h2 className={`font-display mt-3 text-3xl font-black sm:text-4xl ${dark ? "text-white" : "text-stone-900"}`}>{title}</h2>
      {desc && <p className={`mt-3 leading-7 ${dark ? "text-stone-300" : "text-stone-500"}`}>{desc}</p>}
    </div>
  );
}
