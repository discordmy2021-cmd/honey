import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import {
  DEFAULT_STORE_SETTINGS,
  roundMoney,
  type Category,
  type Order,
  type Product,
  type StoreSettings,
  type User,
} from "../data/products";
import { api, getStoredToken, setStoredToken } from "../lib/api";

export type Page =
  | "home"
  | "shop"
  | "about"
  | "contact"
  | "checkout"
  | "success"
  | "account"
  | "wishlist"
  | "login"
  | "register"
  | "admin";

const VALID_PAGES: Page[] = [
  "home", "shop", "about", "contact", "checkout", "success",
  "account", "wishlist", "login", "register", "admin",
];

const PAGE_TITLES: Record<Page, string> = {
  home: "عسل ومناحل صفو الصافيات | عسل طبيعي في الأردن منذ 2018",
  shop: "المتجر | عسل ومناحل صفو الصافيات",
  about: "من نحن | عسل ومناحل صفو الصافيات",
  contact: "تواصل معنا | عسل ومناحل صفو الصافيات",
  checkout: "إتمام الطلب | عسل ومناحل صفو الصافيات",
  success: "تم استلام طلبك | عسل ومناحل صفو الصافيات",
  account: "حسابي وطلباتي | عسل ومناحل صفو الصافيات",
  wishlist: "المفضلة | عسل ومناحل صفو الصافيات",
  login: "تسجيل الدخول | عسل ومناحل صفو الصافيات",
  register: "إنشاء حساب جديد | عسل ومناحل صفو الصافيات",
  admin: "لوحة الإدارة | عسل ومناحل صفو الصافيات",
};

function parseHash(): { page: Page | null; productId: string | null } {
  const raw = window.location.hash.replace(/^#\/?/, "").trim();
  if (!raw) return { page: "home", productId: null };
  const [seg, arg] = raw.split("/");
  if (seg === "product" && arg) {
    return { page: null, productId: arg };
  }
  if (seg === "track") return { page: "account", productId: null };
  if ((VALID_PAGES as string[]).includes(seg)) {
    return { page: seg as Page, productId: null };
  }
  return { page: "home", productId: null };
}

function setHash(target: string, replace = false) {
  try {
    const next = target ? `#/${target}` : "#/";
    if (window.location.hash === next) return;
    if (replace) window.history.replaceState(null, "", next);
    else window.history.pushState(null, "", next);
  } catch {
    // Ignore history restrictions
  }
}

export interface CartItem {
  productId: string;
  sizeLabel?: string;
  qty: number;
}

export interface ResolvedCartItem extends CartItem {
  price: number;
  product: Product;
}

interface Toast {
  id: number;
  title: string;
  desc?: string;
  tone?: "success" | "error" | "info";
}

interface Store {
  loadingStore: boolean;
  products: Product[];
  categories: Category[];
  settings: StoreSettings;
  emailLive: boolean;
  refreshStore: () => Promise<void>;
  getProduct: (id: string) => Product | undefined;

  user: User | null;
  authReady: boolean;
  setSession: (token: string, user: User) => void;
  setUser: (user: User | null) => void;
  logout: () => Promise<void>;
  postLoginPage: Page | null;
  setPostLoginPage: (p: Page | null) => void;

  page: Page;
  go: (p: Page) => void;

  cart: ResolvedCartItem[];
  addToCart: (productId: string, sizeLabel: string | undefined, qty?: number) => void;
  updateQty: (productId: string, sizeLabel: string | undefined, qty: number) => void;
  removeItem: (productId: string, sizeLabel: string | undefined) => void;
  clearCart: () => void;
  cartCount: number;
  subtotal: number;
  shipping: number;
  total: number;
  cartOpen: boolean;
  setCartOpen: (v: boolean) => void;

  quickView: string | null;
  setQuickView: (id: string | null) => void;
  wishlist: string[];
  toggleWish: (id: string) => void;
  toasts: Toast[];
  toast: (title: string, desc?: string, tone?: "success" | "error" | "info") => void;

  lastOrder: Order | null;
  setLastOrder: (o: Order | null) => void;

  shopCategory: string;
  setShopCategory: (c: string) => void;
  shopSearch: string;
  setShopSearch: (s: string) => void;
}

const Ctx = createContext<Store | null>(null);

const load = <T,>(key: string, fallback: T): T => {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
};

const save = (key: string, value: unknown) => {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage restrictions
  }
};

export function StoreProvider({ children }: { children: ReactNode }) {
  const initial = useMemo(() => parseHash(), []);
  const [page, setPage] = useState<Page>(initial.page ?? (initial.productId ? "shop" : "home"));
  const [quickView, setQuickViewState] = useState<string | null>(initial.productId);

  const [loadingStore, setLoadingStore] = useState(true);
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [settings, setSettings] = useState<StoreSettings>(DEFAULT_STORE_SETTINGS);
  const [emailLive, setEmailLive] = useState(false);

  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [postLoginPage, setPostLoginPage] = useState<Page | null>(null);

  const [rawCart, setRawCart] = useState<CartItem[]>(() =>
    load<CartItem[]>("sf_cart", [])
      .filter((x) => x && typeof x.productId === "string" && Number(x.qty) > 0)
      .map((x) => ({ productId: x.productId, sizeLabel: x.sizeLabel, qty: Math.min(50, Math.floor(Number(x.qty))) }))
  );
  const [cartOpen, setCartOpen] = useState(false);
  const [wishlist, setWishlist] = useState<string[]>(() => load<string[]>("sf_wish", []));
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [lastOrder, setLastOrder] = useState<Order | null>(null);
  const [shopCategory, setShopCategory] = useState("all");
  const [shopSearch, setShopSearch] = useState("");

  const toast = useCallback((title: string, desc?: string, tone: "success" | "error" | "info" = "success") => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t, { id, title, desc, tone }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 3600);
  }, []);

  const refreshStore = useCallback(async () => {
    try {
      const data = await api<{
        categories: Category[];
        products: Product[];
        settings: StoreSettings;
        emailLive: boolean;
      }>("/api/store/bootstrap");
      setCategories(data.categories || []);
      setProducts(data.products || []);
      if (data.settings) setSettings(data.settings);
      setEmailLive(Boolean(data.emailLive));
    } catch {
      toast("تعذّر تحميل بيانات المتجر", "تأكد من تشغيل الخادم", "error");
    } finally {
      setLoadingStore(false);
    }
  }, [toast]);

  useEffect(() => {
    refreshStore();
  }, [refreshStore]);

  useEffect(() => {
    const token = getStoredToken();
    if (!token) {
      setAuthReady(true);
      return;
    }
    api<{ user: User }>("/api/auth/me")
      .then((d) => setUser(d.user))
      .catch(() => {
        setStoredToken("");
        setUser(null);
      })
      .finally(() => setAuthReady(true));
  }, []);

  useEffect(() => {
    const onUnauth = () => setUser(null);
    window.addEventListener("sf:unauthorized", onUnauth);
    return () => window.removeEventListener("sf:unauthorized", onUnauth);
  }, []);

  useEffect(() => { save("sf_cart", rawCart); }, [rawCart]);
  useEffect(() => { save("sf_wish", wishlist); }, [wishlist]);

  useEffect(() => {
    const onRoute = () => {
      const parsed = parseHash();
      if (parsed.productId) {
        setQuickViewState(parsed.productId);
      } else {
        setQuickViewState(null);
        if (parsed.page) setPage(parsed.page);
      }
    };
    window.addEventListener("hashchange", onRoute);
    window.addEventListener("popstate", onRoute);
    return () => {
      window.removeEventListener("hashchange", onRoute);
      window.removeEventListener("popstate", onRoute);
    };
  }, []);

  const getProduct = useCallback((id: string) => products.find((p) => p.id === id), [products]);

  useEffect(() => {
    const prod = quickView ? getProduct(quickView) : undefined;
    document.title = prod ? `${prod.name} | ${settings.storeName}` : PAGE_TITLES[page];
  }, [page, quickView, getProduct, settings.storeName]);

  const go = useCallback((p: Page) => {
    setPage(p);
    setCartOpen(false);
    setQuickViewState(null);
    setHash(p === "home" ? "" : p, p === "success");
    window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
  }, []);

  const setQuickView = useCallback((id: string | null) => {
    setQuickViewState(id);
    if (id) setHash(`product/${id}`);
    else setHash(page === "home" ? "" : page, true);
  }, [page]);

  const setSession = useCallback((token: string, u: User) => {
    setStoredToken(token);
    setUser(u);
  }, []);

  const logout = useCallback(async () => {
    try { await api("/api/auth/logout", { method: "POST" }); } catch { /* ignore */ }
    setStoredToken("");
    setUser(null);
    toast("تم تسجيل الخروج بنجاح");
    go("home");
  }, [go, toast]);

  const cart = useMemo<ResolvedCartItem[]>(() => {
    const out: ResolvedCartItem[] = [];
    for (const item of rawCart) {
      const p = products.find((x) => x.id === item.productId && x.active && x.inStock);
      if (!p) continue;
      const size = p.sizes?.find((s) => s.label === item.sizeLabel);
      const price = p.sizes && p.sizes.length > 0 ? (size ? size.price : p.sizes[p.sizes.length - 1].price) : p.price;
      const label = p.sizes && p.sizes.length > 0 ? (size ? size.label : p.sizes[p.sizes.length - 1].label) : undefined;
      out.push({ productId: p.id, sizeLabel: label, qty: item.qty, price, product: p });
    }
    return out;
  }, [rawCart, products]);

  const addToCart = (productId: string, sizeLabel: string | undefined, qty = 1) => {
    const p = getProduct(productId);
    if (!p || !p.inStock) {
      toast("المنتج غير متوفر حالياً", undefined, "error");
      return;
    }
    setRawCart((c) => {
      const i = c.findIndex((x) => x.productId === productId && x.sizeLabel === sizeLabel);
      if (i >= 0) {
        const copy = [...c];
        copy[i] = { ...copy[i], qty: Math.min(50, copy[i].qty + qty) };
        return copy;
      }
      return [...c, { productId, sizeLabel, qty: Math.min(50, qty) }];
    });
    toast("تمت الإضافة إلى السلة", `${p.name}${sizeLabel ? ` — ${sizeLabel}` : ""}`);
  };

  const updateQty = (productId: string, sizeLabel: string | undefined, qty: number) => {
    if (qty <= 0) {
      removeItem(productId, sizeLabel);
      return;
    }
    setRawCart((c) =>
      c.map((x) => (x.productId === productId && x.sizeLabel === sizeLabel ? { ...x, qty: Math.min(50, qty) } : x))
    );
  };

  const removeItem = (productId: string, sizeLabel: string | undefined) => {
    setRawCart((c) => c.filter((x) => !(x.productId === productId && x.sizeLabel === sizeLabel)));
  };

  const clearCart = () => setRawCart([]);

  const toggleWish = (id: string) => {
    setWishlist((w) => {
      if (w.includes(id)) return w.filter((x) => x !== id);
      const p = getProduct(id);
      toast("تمت الإضافة إلى المفضلة", p?.name);
      return [...w, id];
    });
  };

  const cartCount = useMemo(() => cart.reduce((s, x) => s + x.qty, 0), [cart]);
  const subtotal = useMemo(() => roundMoney(cart.reduce((s, x) => s + x.price * x.qty, 0)), [cart]);
  const shipping = subtotal === 0 ? 0 : roundMoney(settings.shippingFee);
  const total = roundMoney(subtotal + shipping);

  const value: Store = {
    loadingStore, products, categories, settings, emailLive, refreshStore, getProduct,
    user, authReady, setSession, setUser, logout, postLoginPage, setPostLoginPage,
    page, go,
    cart, addToCart, updateQty, removeItem, clearCart,
    cartCount, subtotal, shipping, total, cartOpen, setCartOpen,
    quickView, setQuickView, wishlist, toggleWish, toasts, toast,
    lastOrder, setLastOrder,
    shopCategory, setShopCategory, shopSearch, setShopSearch,
  };

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useStore(): Store {
  const s = useContext(Ctx);
  if (!s) throw new Error("useStore outside provider");
  return s;
}
