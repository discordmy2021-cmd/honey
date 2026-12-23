import { StoreProvider, useStore } from "./store/StoreContext";
import { Header, Footer, Floating, Toasts } from "./components/layout";
import { ProductModal, CartDrawer } from "./components/shop";
import Home from "./pages/Home";
import Shop from "./pages/Shop";
import About from "./pages/About";
import Contact from "./pages/Contact";
import { CheckoutPage, SuccessPage, WishlistPage } from "./pages/Checkout";
import AuthPage from "./pages/Auth";
import AccountPage from "./pages/Account";
import AdminPage from "./pages/Admin";
import { Truck, BadgeCheck, Banknote, Leaf } from "lucide-react";

function Marquee() {
  const items = [
    { i: Truck, t: "توصيل لكل محافظات الأردن" },
    { i: BadgeCheck, t: "عسل طبيعي 100%" },
    { i: Banknote, t: "الدفع عند الاستلام أو CliQ" },
    { i: Leaf, t: "منتجات نحل وعناية طبيعية" },
  ];
  const row = [...items, ...items, ...items, ...items];
  return (
    <div className="overflow-hidden border-y border-amber-200 bg-gradient-to-l from-amber-400 via-amber-300 to-amber-400 py-2.5" dir="ltr">
      <div className="marquee-track flex w-max items-center gap-10" dir="rtl">
        {row.map((x, i) => (
          <span key={i} className="flex items-center gap-2 whitespace-nowrap text-[13px] font-black text-[#1c1410]">
            <x.i className="h-4 w-4" />
            {x.t}
            <span className="mr-8 inline-block h-1.5 w-1.5 rounded-full bg-[#1c1410]/40" />
          </span>
        ))}
      </div>
    </div>
  );
}

function Router() {
  const { page } = useStore();
  switch (page) {
    case "shop": return <Shop />;
    case "about": return <About />;
    case "contact": return <Contact />;
    case "checkout": return <CheckoutPage />;
    case "success": return <SuccessPage />;
    case "account": return <AccountPage />;
    case "wishlist": return <WishlistPage />;
    case "login":
    case "register":
      return <AuthPage />;
    default: return <Home />;
  }
}

function Shell() {
  const { page } = useStore();
  if (page === "admin") {
    return (
      <>
        <AdminPage />
        <Toasts />
      </>
    );
  }
  return (
    <div className="min-h-screen bg-[#fffdf7]">
      <Header />
      {page !== "login" && page !== "register" && <Marquee />}
      <main>
        <Router />
      </main>
      <Footer />
      <Floating />
      <Toasts />
      <ProductModal />
      <CartDrawer />
    </div>
  );
}

export default function App() {
  return (
    <StoreProvider>
      <Shell />
    </StoreProvider>
  );
}
