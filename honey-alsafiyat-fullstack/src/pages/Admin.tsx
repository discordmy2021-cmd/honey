import { useCallback, useEffect, useMemo, useState } from "react";
import {
  LayoutDashboard, ShoppingBag, Package, Users, MessageSquare, Mail, Settings as SettingsIcon,
  LogOut, ExternalLink, Menu, X, RefreshCw, Download, Search, Plus, Pencil, Trash2,
  Eye, EyeOff, Star, CheckCircle2, AlertTriangle, Send, ShieldCheck, Lock,
} from "lucide-react";
import {
  ORDER_STATUS_INFO, formatDateAr, formatPrice, normalizeImgUrl, priceRange,
  type Order, type OrderStatus, type Product, type StoreSettings, type User,
} from "../data/products";
import { api, getStoredToken } from "../lib/api";
import { useStore } from "../store/StoreContext";
import { Logo } from "../components/layout";
import AuthPage from "./Auth";
import { OrderDetailModal } from "../components/admin/OrderDetailModal";
import { ProductFormModal } from "../components/admin/ProductFormModal";

type AdminTab = "overview" | "orders" | "products" | "customers" | "messages" | "emails" | "settings";

interface StatsData {
  revenue: number;
  totalOrders: number;
  pendingOrders: number;
  activeOrders: number;
  deliveredOrders: number;
  totalProducts: number;
  outOfStock: number;
  totalCustomers: number;
  verifiedCustomers: number;
  unreadMessages: number;
  emailLive: boolean;
  emailFrom: string;
  recentOrders: Order[];
}

interface CustomerRow {
  id: number;
  name: string;
  email: string;
  phone: string;
  governorate: string;
  address: string;
  emailVerified: boolean;
  createdAt: string;
  ordersCount: number;
  totalSpent: number;
}

interface ContactMessage {
  id: number;
  user_id: number | null;
  name: string;
  email: string;
  phone: string;
  topic: string;
  message: string;
  status: "unread" | "read" | "replied";
  admin_reply: string | null;
  replied_at: string | null;
  created_at: string;
}

interface EmailLogItem {
  id: number;
  toEmail: string;
  subject: string;
  category: string;
  status: "sent" | "preview" | "failed";
  errorMessage: string | null;
  createdAt: string;
  html?: string;
  textBody?: string;
}

const EMAIL_CAT_AR: Record<string, string> = {
  otp: "كود تحقق OTP",
  order_confirm: "تأكيد طلب للعميل",
  order_admin: "إشعار طلب للإدارة",
  order_update: "تحديث حالة طلب",
  contact_admin: "رسالة تواصل جديدة",
  contact_reply: "رد على رسالة",
  test: "رسالة اختبار",
};

const inputCls =
  "w-full rounded-xl border-2 border-stone-100 bg-stone-50/70 px-3.5 py-2.5 text-sm font-medium outline-none transition focus:border-amber-400 focus:bg-white";

export default function AdminPage() {
  const { user, authReady, logout, go, toast, categories, settings, refreshStore, setUser } = useStore();

  const [tab, setTab] = useState<AdminTab>("overview");
  const [sidebarOpen, setSidebarOpen] = useState(false);

  // Overview
  const [stats, setStats] = useState<StatsData | null>(null);
  const [loadingStats, setLoadingStats] = useState(false);

  // Orders
  const [orders, setOrders] = useState<Order[]>([]);
  const [loadingOrders, setLoadingOrders] = useState(false);
  const [orderStatusFilter, setOrderStatusFilter] = useState<string>("all");
  const [orderPayFilter, setOrderPayFilter] = useState<string>("all");
  const [orderQuery, setOrderQuery] = useState("");
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [exportingCsv, setExportingCsv] = useState(false);

  // Products
  const [adminProducts, setAdminProducts] = useState<Product[]>([]);
  const [loadingProducts, setLoadingProducts] = useState(false);
  const [prodQuery, setProdQuery] = useState("");
  const [prodCat, setProdCat] = useState("all");
  const [editingProduct, setEditingProduct] = useState<Product | null | "new">(null);

  // Customers
  const [customers, setCustomers] = useState<CustomerRow[]>([]);
  const [loadingCustomers, setLoadingCustomers] = useState(false);
  const [custQuery, setCustQuery] = useState("");

  // Messages
  const [messages, setMessages] = useState<ContactMessage[]>([]);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [selectedMsg, setSelectedMsg] = useState<ContactMessage | null>(null);
  const [replyText, setReplyText] = useState("");
  const [sendingReply, setSendingReply] = useState(false);

  // Email Logs
  const [emailLogs, setEmailLogs] = useState<EmailLogItem[]>([]);
  const [loadingEmails, setLoadingEmails] = useState(false);
  const [selectedEmail, setSelectedEmail] = useState<EmailLogItem | null>(null);

  // Settings
  const [settingsForm, setSettingsForm] = useState<StoreSettings>(settings);
  const [emailLive, setEmailLive] = useState(false);
  const [emailFrom, setEmailFrom] = useState("");
  const [savingSettings, setSavingSettings] = useState(false);
  const [testEmailTo, setTestEmailTo] = useState("");
  const [sendingTest, setSendingTest] = useState(false);
  const [adminAccount, setAdminAccount] = useState({ name: user?.name || "", email: user?.email || "" });
  const [savingAccount, setSavingAccount] = useState(false);
  const [pwForm, setPwForm] = useState({ currentPassword: "", newPassword: "", confirm: "" });
  const [savingPw, setSavingPw] = useState(false);

  const isAdmin = Boolean(user && user.role === "admin");

  useEffect(() => {
    if (user && user.role === "admin") {
      setAdminAccount({ name: user.name, email: user.email });
    }
  }, [user]);

  const loadStats = useCallback(async () => {
    setLoadingStats(true);
    try {
      const res = await api<StatsData>("/api/admin/stats");
      setStats(res);
      setEmailLive(res.emailLive);
      setEmailFrom(res.emailFrom);
    } catch (err) {
      toast("تعذّر تحميل الإحصائيات", err instanceof Error ? err.message : undefined, "error");
    } finally {
      setLoadingStats(false);
    }
  }, [toast]);

  const loadOrders = useCallback(async () => {
    setLoadingOrders(true);
    try {
      const sp = new URLSearchParams();
      if (orderStatusFilter !== "all") sp.set("status", orderStatusFilter);
      if (orderPayFilter !== "all") sp.set("payment", orderPayFilter);
      if (orderQuery.trim()) sp.set("q", orderQuery.trim());
      const qs = sp.toString();
      const res = await api<{ orders: Order[] }>(`/api/admin/orders${qs ? `?${qs}` : ""}`);
      setOrders(res.orders || []);
    } catch (err) {
      toast("تعذّر تحميل الطلبات", err instanceof Error ? err.message : undefined, "error");
    } finally {
      setLoadingOrders(false);
    }
  }, [orderStatusFilter, orderPayFilter, orderQuery, toast]);

  const loadProducts = useCallback(async () => {
    setLoadingProducts(true);
    try {
      const res = await api<{ products: Product[] }>("/api/admin/products");
      setAdminProducts(res.products || []);
    } catch (err) {
      toast("تعذّر تحميل المنتجات", err instanceof Error ? err.message : undefined, "error");
    } finally {
      setLoadingProducts(false);
    }
  }, [toast]);

  const loadCustomers = useCallback(async () => {
    setLoadingCustomers(true);
    try {
      const qs = custQuery.trim() ? `?q=${encodeURIComponent(custQuery.trim())}` : "";
      const res = await api<{ customers: CustomerRow[] }>(`/api/admin/customers${qs}`);
      setCustomers(res.customers || []);
    } catch (err) {
      toast("تعذّر تحميل العملاء", err instanceof Error ? err.message : undefined, "error");
    } finally {
      setLoadingCustomers(false);
    }
  }, [custQuery, toast]);

  const loadMessages = useCallback(async () => {
    setLoadingMessages(true);
    try {
      const res = await api<{ messages: ContactMessage[] }>("/api/admin/messages");
      setMessages(res.messages || []);
    } catch (err) {
      toast("تعذّر تحميل الرسائل", err instanceof Error ? err.message : undefined, "error");
    } finally {
      setLoadingMessages(false);
    }
  }, [toast]);

  const loadEmailLogs = useCallback(async () => {
    setLoadingEmails(true);
    try {
      const res = await api<{ logs: EmailLogItem[]; emailLive: boolean }>("/api/admin/email-logs");
      setEmailLogs(res.logs || []);
      setEmailLive(res.emailLive);
    } catch (err) {
      toast("تعذّر تحميل سجل الإيميلات", err instanceof Error ? err.message : undefined, "error");
    } finally {
      setLoadingEmails(false);
    }
  }, [toast]);

  const loadSettings = useCallback(async () => {
    try {
      const res = await api<{ settings: StoreSettings; emailLive: boolean; emailFrom: string }>("/api/admin/settings");
      setSettingsForm(res.settings);
      setEmailLive(res.emailLive);
      setEmailFrom(res.emailFrom);
      setTestEmailTo(res.settings.adminNotifyEmail || res.settings.contactEmail || "");
    } catch (err) {
      toast("تعذّر تحميل الإعدادات", err instanceof Error ? err.message : undefined, "error");
    }
  }, [toast]);

  useEffect(() => {
    if (!isAdmin) return;
    loadStats();
  }, [isAdmin, loadStats]);

  useEffect(() => {
    if (!isAdmin) return;
    if (tab === "orders") loadOrders();
    if (tab === "products") loadProducts();
    if (tab === "customers") loadCustomers();
    if (tab === "messages") loadMessages();
    if (tab === "emails") loadEmailLogs();
    if (tab === "settings") loadSettings();
  }, [isAdmin, tab, loadOrders, loadProducts, loadCustomers, loadMessages, loadEmailLogs, loadSettings]);

  const filteredProducts = useMemo(() => {
    return adminProducts.filter((p) => {
      if (prodCat !== "all" && p.category !== prodCat) return false;
      if (prodQuery.trim()) {
        const q = prodQuery.trim().toLowerCase();
        return p.name.toLowerCase().includes(q) || p.desc.toLowerCase().includes(q);
      }
      return true;
    });
  }, [adminProducts, prodCat, prodQuery]);

  if (!authReady) {
    return <div className="flex min-h-screen items-center justify-center bg-amber-50/40 text-sm font-bold text-stone-500">جارٍ التحميل...</div>;
  }

  if (!user || user.role !== "admin") {
    return (
      <div className="min-h-screen bg-[#1c1410]">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4">
          <button onClick={() => go("home")} className="text-right">
            <Logo dark />
          </button>
          <button onClick={() => go("home")} className="flex items-center gap-1.5 rounded-xl bg-white/10 px-4 py-2 text-xs font-black text-white hover:bg-amber-500 hover:text-[#1c1410]">
            <ExternalLink className="h-4 w-4" /> العودة للمتجر
          </button>
        </div>
        {user && user.role !== "admin" && (
          <div className="mx-auto max-w-md px-4 pt-4">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-amber-500/15 p-4 text-xs font-bold text-amber-200 ring-1 ring-amber-400/30">
              <span>أنت مسجّل حالياً كعميل ({user.email}). سجّل بحساب الإدارة أدناه.</span>
              <button onClick={logout} className="rounded-lg bg-amber-500 px-3 py-1 text-[11px] font-black text-[#1c1410]">
                تسجيل خروج
              </button>
            </div>
          </div>
        )}
        <AuthPage adminPortal />
      </div>
    );
  }

  const exportOrdersCsv = async () => {
    setExportingCsv(true);
    try {
      const token = getStoredToken();
      const res = await fetch("/api/admin/orders/export.csv", {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (!res.ok) throw new Error("فشل التصدير");
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `orders-alsafiyat-${new Date().toISOString().slice(0, 10)}.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      toast("تم تصدير ملف CSV بنجاح");
    } catch {
      toast("تعذّر تصدير الطلبات", undefined, "error");
    } finally {
      setExportingCsv(false);
    }
  };

  const toggleProductFlag = async (p: Product, field: "inStock" | "active" | "featured") => {
    try {
      const res = await api<{ product: Product }>(`/api/admin/products/${encodeURIComponent(p.id)}/flags`, {
        method: "PATCH",
        body: { [field]: !p[field] },
      });
      setAdminProducts((prev) => prev.map((x) => (x.id === p.id ? res.product : x)));
      refreshStore();
    } catch (err) {
      toast("تعذّر التحديث", err instanceof Error ? err.message : undefined, "error");
    }
  };

  const deleteProduct = async (p: Product) => {
    if (!window.confirm(`هل أنت متأكد من حذف «${p.name}»؟`)) return;
    try {
      await api(`/api/admin/products/${encodeURIComponent(p.id)}`, { method: "DELETE" });
      setAdminProducts((prev) => prev.filter((x) => x.id !== p.id));
      toast("تم حذف المنتج");
      refreshStore();
      loadStats();
    } catch (err) {
      toast("تعذّر الحذف", err instanceof Error ? err.message : undefined, "error");
    }
  };

  const toggleCustomerVerify = async (c: CustomerRow) => {
    try {
      const res = await api<{ emailVerified: boolean }>(`/api/admin/customers/${c.id}/verify`, {
        method: "PATCH",
        body: { verified: !c.emailVerified },
      });
      setCustomers((prev) => prev.map((x) => (x.id === c.id ? { ...x, emailVerified: res.emailVerified } : x)));
      toast(res.emailVerified ? "تم توثيق حساب العميل" : "تم إلغاء توثيق الحساب");
      loadStats();
    } catch (err) {
      toast("تعذّر التحديث", err instanceof Error ? err.message : undefined, "error");
    }
  };

  const openMessage = async (m: ContactMessage) => {
    setSelectedMsg(m);
    setReplyText(m.admin_reply || "");
    if (m.status === "unread") {
      try {
        const res = await api<{ message: ContactMessage }>(`/api/admin/messages/${m.id}/read`, { method: "PATCH" });
        setMessages((prev) => prev.map((x) => (x.id === m.id ? res.message : x)));
        setSelectedMsg(res.message);
        loadStats();
      } catch { /* ignore */ }
    }
  };

  const sendReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedMsg || !replyText.trim()) return;
    setSendingReply(true);
    try {
      const res = await api<{ record: ContactMessage; message: string; emailResult?: { mode?: string } }>(
        `/api/admin/messages/${selectedMsg.id}/reply`,
        { body: { reply: replyText } }
      );
      setMessages((prev) => prev.map((x) => (x.id === selectedMsg.id ? res.record : x)));
      setSelectedMsg(res.record);
      toast(res.message, undefined, res.emailResult?.mode === "failed" ? "error" : "success");
    } catch (err) {
      toast("تعذّر إرسال الرد", err instanceof Error ? err.message : undefined, "error");
    } finally {
      setSendingReply(false);
    }
  };

  const deleteMessage = async (id: number) => {
    if (!window.confirm("حذف هذه الرسالة نهائياً؟")) return;
    try {
      await api(`/api/admin/messages/${id}`, { method: "DELETE" });
      setMessages((prev) => prev.filter((x) => x.id !== id));
      if (selectedMsg?.id === id) setSelectedMsg(null);
      toast("تم حذف الرسالة");
      loadStats();
    } catch {
      toast("تعذّر الحذف", undefined, "error");
    }
  };

  const openEmailLog = async (item: EmailLogItem) => {
    try {
      const res = await api<{ log: EmailLogItem }>(`/api/admin/email-logs/${item.id}`);
      setSelectedEmail(res.log);
    } catch {
      toast("تعذّر فتح معاينة الإيميل", undefined, "error");
    }
  };

  const saveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSettings(true);
    try {
      const res = await api<{ settings: StoreSettings; message: string }>("/api/admin/settings", {
        method: "PUT",
        body: settingsForm,
      });
      setSettingsForm(res.settings);
      await refreshStore();
      toast(res.message);
    } catch (err) {
      toast("تعذّر حفظ الإعدادات", err instanceof Error ? err.message : undefined, "error");
    } finally {
      setSavingSettings(false);
    }
  };

  const sendTestEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    setSendingTest(true);
    try {
      const res = await api<{ message: string; result?: { mode?: string } }>("/api/admin/test-email", {
        body: { to: testEmailTo },
      });
      toast(res.message, undefined, res.result?.mode === "failed" ? "error" : "success");
    } catch (err) {
      toast("تعذّر الإرسال", err instanceof Error ? err.message : undefined, "error");
    } finally {
      setSendingTest(false);
    }
  };

  const saveAdminAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingAccount(true);
    try {
      const res = await api<{ user: User; message: string }>("/api/admin/account-email", {
        method: "PATCH",
        body: adminAccount,
      });
      setUser(res.user);
      toast(res.message);
    } catch (err) {
      toast("تعذّر التحديث", err instanceof Error ? err.message : undefined, "error");
    } finally {
      setSavingAccount(false);
    }
  };

  const saveAdminPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (pwForm.newPassword !== pwForm.confirm) {
      toast("كلمتا المرور غير متطابقتين", undefined, "error");
      return;
    }
    setSavingPw(true);
    try {
      const res = await api<{ user: User; message: string }>("/api/auth/change-password", {
        body: { currentPassword: pwForm.currentPassword, newPassword: pwForm.newPassword },
      });
      setUser(res.user);
      setPwForm({ currentPassword: "", newPassword: "", confirm: "" });
      toast(res.message);
    } catch (err) {
      toast("تعذّر تغيير كلمة المرور", err instanceof Error ? err.message : undefined, "error");
    } finally {
      setSavingPw(false);
    }
  };

  const navItems: { id: AdminTab; label: string; icon: typeof LayoutDashboard; badge?: number }[] = [
    { id: "overview", label: "نظرة عامة", icon: LayoutDashboard },
    { id: "orders", label: "الطلبات", icon: ShoppingBag, badge: stats?.pendingOrders },
    { id: "products", label: "المنتجات", icon: Package },
    { id: "customers", label: "العملاء", icon: Users },
    { id: "messages", label: "رسائل العملاء", icon: MessageSquare, badge: stats?.unreadMessages },
    { id: "emails", label: "سجل الإيميلات", icon: Mail },
    { id: "settings", label: "الإعدادات والحساب", icon: SettingsIcon },
  ];

  const catName = (id: string) => categories.find((c) => c.id === id)?.name || id;

  return (
    <div className="flex min-h-screen bg-stone-100/70">
      {/* Mobile Sidebar Backdrop */}
      {sidebarOpen && (
        <div onClick={() => setSidebarOpen(false)} className="no-print fixed inset-0 z-40 bg-black/50 lg:hidden" />
      )}

      {/* Sidebar */}
      <aside
        className={`no-print fixed inset-y-0 right-0 z-40 flex w-64 flex-col bg-[#1c1410] text-white shadow-2xl transition-transform lg:sticky lg:top-0 lg:h-screen lg:translate-x-0 ${
          sidebarOpen ? "translate-x-0" : "translate-x-full"
        }`}
      >
        <div className="flex items-center justify-between border-b border-white/10 p-5">
          <div>
            <Logo dark />
            <p className="mt-1 flex items-center gap-1 text-[11px] font-black text-amber-400">
              <ShieldCheck className="h-3.5 w-3.5" /> لوحة الإدارة
            </p>
          </div>
          <button onClick={() => setSidebarOpen(false)} className="rounded-lg p-1.5 text-stone-400 hover:bg-white/10 lg:hidden" aria-label="إغلاق القائمة">
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto p-3">
          {navItems.map((item) => {
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => { setTab(item.id); setSidebarOpen(false); }}
                className={`flex w-full items-center justify-between rounded-xl px-3.5 py-2.5 text-sm font-black transition ${
                  active ? "bg-amber-500 text-[#1c1410] shadow-lg" : "text-stone-300 hover:bg-white/10 hover:text-white"
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <item.icon className="h-4 w-4" /> {item.label}
                </span>
                {item.badge !== undefined && item.badge > 0 && (
                  <span className={`rounded-full px-2 py-0.5 text-[11px] font-black ${active ? "bg-[#1c1410] text-amber-400" : "bg-rose-500 text-white"}`}>
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="space-y-2 border-t border-white/10 p-4">
          <div className="rounded-xl bg-white/5 px-3 py-2 text-xs">
            <p className="truncate font-black text-white">{user.name}</p>
            <p className="truncate text-[11px] text-stone-400" dir="ltr">{user.email}</p>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <button onClick={() => go("home")} className="flex items-center justify-center gap-1 rounded-xl bg-white/10 py-2 text-xs font-black text-white hover:bg-white/20">
              <ExternalLink className="h-3.5 w-3.5" /> المتجر
            </button>
            <button onClick={logout} className="flex items-center justify-center gap-1 rounded-xl bg-rose-500/20 py-2 text-xs font-black text-rose-300 hover:bg-rose-600 hover:text-white">
              <LogOut className="h-3.5 w-3.5" /> خروج
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top bar */}
        <header className="no-print sticky top-0 z-30 flex flex-wrap items-center justify-between gap-3 border-b border-stone-200 bg-white/90 px-4 py-3 backdrop-blur sm:px-6">
          <div className="flex items-center gap-3">
            <button onClick={() => setSidebarOpen(true)} className="rounded-xl bg-stone-100 p-2 text-stone-700 lg:hidden" aria-label="القائمة">
              <Menu className="h-5 w-5" />
            </button>
            <h1 className="font-display text-lg font-black text-stone-900 sm:text-xl">
              {navItems.find((n) => n.id === tab)?.label}
            </h1>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setTab("emails")}
              className={`flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-black ${
                emailLive ? "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200" : "bg-amber-50 text-amber-800 ring-1 ring-amber-200"
              }`}
            >
              <Mail className="h-3.5 w-3.5" />
              {emailLive ? "البريد مفعّل (Resend)" : "البريد: وضع المعاينة"}
            </button>
          </div>
        </header>

        <main className="no-print flex-1 space-y-5 p-4 sm:p-6">
          {user.mustChangePassword && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-rose-50 px-5 py-3.5 text-sm font-bold text-rose-800 ring-1 ring-rose-200">
              <span className="flex items-center gap-2">
                <AlertTriangle className="h-5 w-5 shrink-0 text-rose-600" />
                تستخدم حالياً كلمة المرور الأولية التلقائية. يُنصح بتغييرها فوراً لحماية لوحة الإدارة.
              </span>
              <button onClick={() => setTab("settings")} className="rounded-xl bg-rose-600 px-4 py-1.5 text-xs font-black text-white hover:bg-rose-700">
                تغيير كلمة المرور الآن
              </button>
            </div>
          )}

          {/* OVERVIEW */}
          {tab === "overview" && (
            <div className="space-y-6">
              <div className="flex justify-end">
                <button onClick={loadStats} className="flex items-center gap-1.5 rounded-xl bg-white px-3.5 py-2 text-xs font-black text-stone-600 shadow-sm ring-1 ring-stone-200 hover:text-amber-700">
                  <RefreshCw className={`h-3.5 w-3.5 ${loadingStats ? "animate-spin" : ""}`} /> تحديث الإحصائيات
                </button>
              </div>
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                {[
                  { label: "إجمالي المبيعات (غير الملغاة)", value: stats ? formatPrice(stats.revenue) : "—", sub: `${stats?.deliveredOrders ?? 0} طلب تم توصيله`, bg: "bg-[#1c1410] text-white", accent: "text-amber-400" },
                  { label: "إجمالي الطلبات", value: stats?.totalOrders ?? "—", sub: `${stats?.pendingOrders ?? 0} قيد المراجعة • ${stats?.activeOrders ?? 0} نشط`, bg: "bg-white text-stone-900", accent: "text-amber-600" },
                  { label: "المنتجات", value: stats?.totalProducts ?? "—", sub: `${stats?.outOfStock ?? 0} غير متوفر بالمخزون`, bg: "bg-white text-stone-900", accent: "text-emerald-600" },
                  { label: "العملاء المسجلون", value: stats?.totalCustomers ?? "—", sub: `${stats?.verifiedCustomers ?? 0} موثّق بالبريد`, bg: "bg-white text-stone-900", accent: "text-sky-600" },
                ].map((k) => (
                  <div key={k.label} className={`rounded-3xl p-5 shadow-sm ring-1 ring-stone-200/70 ${k.bg}`}>
                    <p className="text-xs font-bold opacity-70">{k.label}</p>
                    <p className={`font-display mt-2 text-3xl font-black ${k.accent}`}>{k.value}</p>
                    <p className="mt-1.5 text-xs font-medium opacity-75">{k.sub}</p>
                  </div>
                ))}
              </div>

              <div className="rounded-3xl bg-white p-5 shadow-sm ring-1 ring-stone-200/70">
                <div className="mb-4 flex items-center justify-between">
                  <h2 className="font-display text-lg font-black text-stone-900">أحدث الطلبات</h2>
                  <button onClick={() => setTab("orders")} className="text-xs font-black text-amber-700 hover:underline">
                    عرض كل الطلبات ←
                  </button>
                </div>
                {!stats || stats.recentOrders.length === 0 ? (
                  <p className="py-10 text-center text-sm font-bold text-stone-400">لا توجد طلبات حتى الآن.</p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-right text-sm">
                      <thead className="border-b border-stone-100 text-xs font-black text-stone-500">
                        <tr>
                          <th className="px-3 py-2.5">الطلب</th>
                          <th className="px-3 py-2.5">العميل</th>
                          <th className="px-3 py-2.5">المحافظة</th>
                          <th className="px-3 py-2.5">الإجمالي</th>
                          <th className="px-3 py-2.5">الحالة</th>
                          <th className="px-3 py-2.5">التاريخ</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-stone-100 text-xs">
                        {stats.recentOrders.map((o) => {
                          const st = ORDER_STATUS_INFO[o.status] || ORDER_STATUS_INFO.pending;
                          return (
                            <tr key={o.id} onClick={() => setSelectedOrder(o)} className="cursor-pointer transition hover:bg-amber-50/50">
                              <td className="px-3 py-3 font-black" dir="ltr">{o.id}</td>
                              <td className="px-3 py-3 font-bold text-stone-800">{o.name}</td>
                              <td className="px-3 py-3 text-stone-600">{o.governorate}</td>
                              <td className="px-3 py-3 font-black text-amber-700">{formatPrice(o.total)}</td>
                              <td className="px-3 py-3">
                                <span className={`rounded-full px-2.5 py-1 text-[11px] font-black ring-1 ${st.badgeCls}`}>{st.label}</span>
                              </td>
                              <td className="px-3 py-3 text-stone-500">{formatDateAr(o.createdAt, true)}</td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ORDERS */}
          {tab === "orders" && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-2 rounded-2xl bg-white p-3 shadow-sm ring-1 ring-stone-200/70">
                <div className="relative min-w-[220px] flex-1">
                  <Search className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
                  <input
                    value={orderQuery}
                    onChange={(e) => setOrderQuery(e.target.value)}
                    placeholder="ابحث برقم الطلب، الاسم، الإيميل، الهاتف..."
                    className={`${inputCls} pr-9`}
                  />
                </div>
                <select value={orderStatusFilter} onChange={(e) => setOrderStatusFilter(e.target.value)} className={`${inputCls} w-auto`}>
                  <option value="all">كل الحالات</option>
                  {(Object.keys(ORDER_STATUS_INFO) as OrderStatus[]).map((k) => (
                    <option key={k} value={k}>{ORDER_STATUS_INFO[k].label}</option>
                  ))}
                </select>
                <select value={orderPayFilter} onChange={(e) => setOrderPayFilter(e.target.value)} className={`${inputCls} w-auto`}>
                  <option value="all">كل طرق الدفع</option>
                  <option value="cod">عند الاستلام</option>
                  <option value="cliq">CliQ</option>
                </select>
                <button onClick={loadOrders} className="flex items-center gap-1.5 rounded-xl bg-stone-100 px-3.5 py-2.5 text-xs font-black text-stone-700 hover:bg-stone-200">
                  <RefreshCw className={`h-4 w-4 ${loadingOrders ? "animate-spin" : ""}`} /> تحديث
                </button>
                <button disabled={exportingCsv} onClick={exportOrdersCsv} className="flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2.5 text-xs font-black text-white hover:bg-emerald-700 disabled:opacity-60">
                  <Download className="h-4 w-4" /> تصدير CSV
                </button>
              </div>

              <div className="overflow-hidden rounded-3xl bg-white shadow-sm ring-1 ring-stone-200/70">
                {loadingOrders ? (
                  <p className="py-16 text-center text-sm font-bold text-stone-400">جارٍ تحميل الطلبات...</p>
                ) : orders.length === 0 ? (
                  <p className="py-16 text-center text-sm font-bold text-stone-400">لا توجد طلبات مطابقة.</p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-right text-sm">
                      <thead className="bg-stone-50 text-xs font-black text-stone-500">
                        <tr>
                          <th className="px-4 py-3">رقم الطلب</th>
                          <th className="px-4 py-3">العميل</th>
                          <th className="px-4 py-3">العنوان</th>
                          <th className="px-4 py-3">الدفع</th>
                          <th className="px-4 py-3">الإجمالي</th>
                          <th className="px-4 py-3">الحالة</th>
                          <th className="px-4 py-3">التاريخ</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-stone-100 text-xs">
                        {orders.map((o) => {
                          const st = ORDER_STATUS_INFO[o.status] || ORDER_STATUS_INFO.pending;
                          return (
                            <tr key={o.id} onClick={() => setSelectedOrder(o)} className="cursor-pointer transition hover:bg-amber-50/50">
                              <td className="px-4 py-3 font-black text-stone-900" dir="ltr">{o.id}</td>
                              <td className="px-4 py-3">
                                <p className="font-black text-stone-800">{o.name}</p>
                                <p className="text-[11px] text-stone-400" dir="ltr">{o.phone}</p>
                              </td>
                              <td className="px-4 py-3 text-stone-600">{o.governorate}</td>
                              <td className="px-4 py-3">
                                <p className="font-bold">{o.paymentMethod === "cliq" ? "CliQ" : "عند الاستلام"}</p>
                                <span className={`text-[10px] font-black ${o.paymentStatus === "paid" ? "text-emerald-600" : "text-amber-600"}`}>
                                  {o.paymentStatus === "paid" ? "مدفوع" : "غير مدفوع"}
                                </span>
                              </td>
                              <td className="px-4 py-3 font-black text-amber-700">{formatPrice(o.total)}</td>
                              <td className="px-4 py-3">
                                <span className={`rounded-full px-2.5 py-1 text-[11px] font-black ring-1 ${st.badgeCls}`}>{st.label}</span>
                              </td>
                              <td className="px-4 py-3 text-stone-500">{formatDateAr(o.createdAt, true)}</td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* PRODUCTS */}
          {tab === "products" && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-2 rounded-2xl bg-white p-3 shadow-sm ring-1 ring-stone-200/70">
                <div className="relative min-w-[200px] flex-1">
                  <Search className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
                  <input value={prodQuery} onChange={(e) => setProdQuery(e.target.value)} placeholder="ابحث عن منتج..." className={`${inputCls} pr-9`} />
                </div>
                <select value={prodCat} onChange={(e) => setProdCat(e.target.value)} className={`${inputCls} w-auto`}>
                  <option value="all">كل الأقسام ({adminProducts.length})</option>
                  {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
                <button
                  onClick={() => setEditingProduct("new")}
                  className="flex items-center gap-1.5 rounded-xl bg-[#1c1410] px-4 py-2.5 text-xs font-black text-white shadow hover:bg-amber-500"
                >
                  <Plus className="h-4 w-4" /> إضافة منتج جديد
                </button>
              </div>

              {loadingProducts ? (
                <div className="rounded-3xl bg-white py-16 text-center text-sm font-bold text-stone-400">جارٍ تحميل المنتجات...</div>
              ) : (
                <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                  {filteredProducts.map((p) => (
                    <div key={p.id} className={`flex flex-col justify-between gap-3 rounded-3xl bg-white p-4 shadow-sm ring-1 ${p.active ? "ring-stone-200/70" : "opacity-70 ring-rose-200"}`}>
                      <div className="flex gap-3">
                        <img src={normalizeImgUrl(p.image)} alt={p.name} className="h-20 w-20 shrink-0 rounded-2xl object-cover" />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-start justify-between gap-2">
                            <h3 className="truncate font-black text-stone-900">{p.name}</h3>
                            {p.badge && (
                              <span className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-black text-white ${p.badgeColor || "bg-amber-500"}`}>
                                {p.badge}
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] font-bold text-stone-400">{catName(p.category)}</p>
                          <p className="mt-1 text-sm font-black text-amber-700">{priceRange(p)}</p>
                          <p className="text-[11px] text-stone-500">
                            {p.sizes && p.sizes.length > 0 ? `${p.sizes.length} أحجام` : p.unit || "حجم واحد"}
                          </p>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-stone-100 pt-3">
                        <div className="flex flex-wrap gap-1">
                          <button
                            onClick={() => toggleProductFlag(p, "inStock")}
                            className={`rounded-lg px-2 py-1 text-[11px] font-black ${p.inStock ? "bg-emerald-50 text-emerald-700" : "bg-rose-50 text-rose-700"}`}
                          >
                            {p.inStock ? "متوفر" : "نفد"}
                          </button>
                          <button
                            onClick={() => toggleProductFlag(p, "active")}
                            className={`flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-black ${p.active ? "bg-sky-50 text-sky-700" : "bg-stone-100 text-stone-500"}`}
                          >
                            {p.active ? <Eye className="h-3 w-3" /> : <EyeOff className="h-3 w-3" />}
                            {p.active ? "ظاهر" : "مخفي"}
                          </button>
                          <button
                            onClick={() => toggleProductFlag(p, "featured")}
                            className={`flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-black ${p.featured ? "bg-amber-100 text-amber-800" : "bg-stone-100 text-stone-400"}`}
                            title="منتج مميز"
                          >
                            <Star className={`h-3 w-3 ${p.featured ? "fill-amber-500 text-amber-500" : ""}`} />
                          </button>
                        </div>
                        <div className="flex gap-1">
                          <button onClick={() => setEditingProduct(p)} className="rounded-lg bg-stone-100 p-2 text-stone-700 hover:bg-amber-100 hover:text-amber-800" aria-label="تعديل">
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button onClick={() => deleteProduct(p)} className="rounded-lg bg-rose-50 p-2 text-rose-600 hover:bg-rose-100" aria-label="حذف">
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* CUSTOMERS */}
          {tab === "customers" && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-2 rounded-2xl bg-white p-3 shadow-sm ring-1 ring-stone-200/70">
                <div className="relative min-w-[220px] flex-1">
                  <Search className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
                  <input value={custQuery} onChange={(e) => setCustQuery(e.target.value)} placeholder="ابحث بالاسم أو الإيميل أو الهاتف..." className={`${inputCls} pr-9`} />
                </div>
                <button onClick={loadCustomers} className="flex items-center gap-1.5 rounded-xl bg-stone-100 px-3.5 py-2.5 text-xs font-black text-stone-700">
                  <RefreshCw className={`h-4 w-4 ${loadingCustomers ? "animate-spin" : ""}`} /> تحديث
                </button>
              </div>

              <div className="overflow-hidden rounded-3xl bg-white shadow-sm ring-1 ring-stone-200/70">
                {loadingCustomers ? (
                  <p className="py-16 text-center text-sm font-bold text-stone-400">جارٍ التحميل...</p>
                ) : customers.length === 0 ? (
                  <p className="py-16 text-center text-sm font-bold text-stone-400">لا يوجد عملاء مسجلون بعد.</p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-right text-sm">
                      <thead className="bg-stone-50 text-xs font-black text-stone-500">
                        <tr>
                          <th className="px-4 py-3">العميل</th>
                          <th className="px-4 py-3">الهاتف</th>
                          <th className="px-4 py-3">المحافظة</th>
                          <th className="px-4 py-3">التوثيق</th>
                          <th className="px-4 py-3">الطلبات</th>
                          <th className="px-4 py-3">إجمالي الإنفاق</th>
                          <th className="px-4 py-3">إجراء</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-stone-100 text-xs">
                        {customers.map((c) => (
                          <tr key={c.id} className="hover:bg-stone-50">
                            <td className="px-4 py-3">
                              <p className="font-black text-stone-900">{c.name}</p>
                              <p className="text-[11px] text-stone-400" dir="ltr">{c.email}</p>
                            </td>
                            <td className="px-4 py-3" dir="ltr">{c.phone || "—"}</td>
                            <td className="px-4 py-3">{c.governorate || "—"}</td>
                            <td className="px-4 py-3">
                              <button
                                onClick={() => toggleCustomerVerify(c)}
                                className={`flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-black ${
                                  c.emailVerified ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-800"
                                }`}
                              >
                                <CheckCircle2 className="h-3.5 w-3.5" />
                                {c.emailVerified ? "موثّق" : "غير موثّق (اضغط للتوثيق)"}
                              </button>
                            </td>
                            <td className="px-4 py-3 font-black">{c.ordersCount}</td>
                            <td className="px-4 py-3 font-black text-amber-700">{formatPrice(c.totalSpent)}</td>
                            <td className="px-4 py-3">
                              <button
                                onClick={() => { setOrderQuery(c.email); setOrderStatusFilter("all"); setTab("orders"); }}
                                className="rounded-lg bg-amber-50 px-2.5 py-1.5 text-[11px] font-black text-amber-800 hover:bg-amber-100"
                              >
                                عرض الطلبات
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* MESSAGES */}
          {tab === "messages" && (
            <div className="grid gap-4 lg:grid-cols-5">
              <div className="space-y-2 lg:col-span-2">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-black text-stone-500">الرسائل ({messages.length})</p>
                  <button onClick={loadMessages} className="text-xs font-black text-amber-700">تحديث</button>
                </div>
                {loadingMessages ? (
                  <p className="rounded-2xl bg-white py-12 text-center text-xs font-bold text-stone-400">جارٍ التحميل...</p>
                ) : messages.length === 0 ? (
                  <p className="rounded-2xl bg-white py-12 text-center text-xs font-bold text-stone-400">لا توجد رسائل بعد.</p>
                ) : (
                  messages.map((m) => (
                    <button
                      key={m.id}
                      onClick={() => openMessage(m)}
                      className={`w-full rounded-2xl p-4 text-right transition ${
                        selectedMsg?.id === m.id
                          ? "bg-[#1c1410] text-white shadow-lg"
                          : m.status === "unread"
                            ? "bg-amber-50 ring-2 ring-amber-300"
                            : "bg-white ring-1 ring-stone-200/70 hover:bg-stone-50"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate text-sm font-black">{m.name}</span>
                        <span className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-black ${
                          m.status === "unread" ? "bg-rose-500 text-white" : m.status === "replied" ? "bg-emerald-500 text-white" : "bg-stone-200 text-stone-700"
                        }`}>
                          {m.status === "unread" ? "جديدة" : m.status === "replied" ? "تم الرد" : "مقروءة"}
                        </span>
                      </div>
                      <p className="mt-0.5 truncate text-xs opacity-75">{m.topic}</p>
                      <p className="mt-1 line-clamp-2 text-xs opacity-70">{m.message}</p>
                      <p className="mt-1.5 text-[10px] opacity-55">{formatDateAr(m.created_at, true)}</p>
                    </button>
                  ))
                )}
              </div>

              <div className="lg:col-span-3">
                {selectedMsg ? (
                  <div className="space-y-4 rounded-3xl bg-white p-6 shadow-sm ring-1 ring-stone-200/70">
                    <div className="flex items-start justify-between gap-3 border-b border-stone-100 pb-4">
                      <div>
                        <span className="rounded-full bg-amber-100 px-3 py-0.5 text-[11px] font-black text-amber-800">{selectedMsg.topic}</span>
                        <h3 className="font-display mt-2 text-xl font-black text-stone-900">{selectedMsg.name}</h3>
                        <p className="text-xs text-stone-500" dir="ltr">
                          {selectedMsg.email}{selectedMsg.phone ? ` • ${selectedMsg.phone}` : ""}
                        </p>
                        <p className="mt-1 text-[11px] text-stone-400">{formatDateAr(selectedMsg.created_at, true)}</p>
                      </div>
                      <button onClick={() => deleteMessage(selectedMsg.id)} className="rounded-xl bg-rose-50 p-2 text-rose-600 hover:bg-rose-100" aria-label="حذف">
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>

                    <div className="whitespace-pre-wrap rounded-2xl bg-stone-50 p-4 text-sm leading-7 text-stone-700">
                      {selectedMsg.message}
                    </div>

                    {selectedMsg.admin_reply && (
                      <div className="rounded-2xl bg-emerald-50 p-4 text-sm text-emerald-900 ring-1 ring-emerald-200">
                        <p className="text-xs font-black text-emerald-700">
                          الرد السابق {selectedMsg.replied_at ? `(${formatDateAr(selectedMsg.replied_at, true)})` : ""}:
                        </p>
                        <p className="mt-1 whitespace-pre-wrap leading-6">{selectedMsg.admin_reply}</p>
                      </div>
                    )}

                    <form onSubmit={sendReply} className="space-y-3">
                      <label className="block text-xs font-black text-stone-600">
                        الرد عبر البريد الإلكتروني (<span dir="ltr">{selectedMsg.email}</span>)
                      </label>
                      <textarea
                        required
                        rows={4}
                        value={replyText}
                        onChange={(e) => setReplyText(e.target.value)}
                        placeholder="اكتب ردك هنا..."
                        className={`${inputCls} resize-none`}
                      />
                      <button disabled={sendingReply} className="flex items-center gap-2 rounded-xl bg-[#1c1410] px-6 py-3 text-sm font-black text-white shadow hover:bg-amber-500 disabled:opacity-60">
                        <Send className="h-4 w-4" /> {sendingReply ? "جارٍ الإرسال..." : "إرسال الرد بالإيميل"}
                      </button>
                    </form>
                  </div>
                ) : (
                  <div className="flex h-64 items-center justify-center rounded-3xl border-2 border-dashed border-stone-200 text-sm font-bold text-stone-400">
                    اختر رسالة لعرضها والرد عليها
                  </div>
                )}
              </div>
            </div>
          )}

          {/* EMAIL LOGS */}
          {tab === "emails" && (
            <div className="space-y-4">
              {!emailLive && (
                <div className="rounded-2xl bg-amber-50 px-5 py-3.5 text-xs font-bold leading-6 text-amber-900 ring-1 ring-amber-200">
                  <strong>وضع المعاينة مفعّل:</strong> لم يتم ضبط <code>RESEND_API_KEY</code> بعد، لذلك تُحفظ جميع الإيميلات الصادرة (تأكيد الطلبات، التحديثات، الردود، ورسائل OTP) هنا للمعاينة دون إرسال فعلي. أضف المفتاح في ملف <code>.env</code> أو إعدادات الاستضافة لتفعيل الإرسال الحقيقي.
                </div>
              )}
              <div className="grid gap-4 lg:grid-cols-5">
                <div className="space-y-2 lg:col-span-2">
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-black text-stone-500">آخر 100 رسالة ({emailLogs.length})</p>
                    <button onClick={loadEmailLogs} className="text-xs font-black text-amber-700">تحديث</button>
                  </div>
                  <div className="max-h-[65vh] space-y-2 overflow-y-auto pl-1">
                    {loadingEmails ? (
                      <p className="rounded-2xl bg-white py-12 text-center text-xs font-bold text-stone-400">جارٍ التحميل...</p>
                    ) : emailLogs.length === 0 ? (
                      <p className="rounded-2xl bg-white py-12 text-center text-xs font-bold text-stone-400">سجل الإيميلات فارغ.</p>
                    ) : (
                      emailLogs.map((l) => (
                        <button
                          key={l.id}
                          onClick={() => openEmailLog(l)}
                          className={`w-full rounded-2xl p-3.5 text-right transition ${
                            selectedEmail?.id === l.id ? "bg-[#1c1410] text-white shadow" : "bg-white ring-1 ring-stone-200/70 hover:bg-stone-50"
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="truncate text-[11px] font-black opacity-75">{EMAIL_CAT_AR[l.category] || l.category}</span>
                            <span className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-black ${
                              l.status === "sent" ? "bg-emerald-500 text-white" : l.status === "preview" ? "bg-amber-400 text-[#1c1410]" : "bg-rose-500 text-white"
                            }`}>
                              {l.status === "sent" ? "أُرسل" : l.status === "preview" ? "معاينة" : "فشل"}
                            </span>
                          </div>
                          <p className="mt-1 truncate text-xs font-black">{l.subject}</p>
                          <p className="mt-0.5 truncate text-[11px] opacity-70" dir="ltr">{l.toEmail}</p>
                          <p className="mt-1 text-[10px] opacity-55">{formatDateAr(l.createdAt, true)}</p>
                        </button>
                      ))
                    )}
                  </div>
                </div>

                <div className="lg:col-span-3">
                  {selectedEmail ? (
                    <div className="overflow-hidden rounded-3xl bg-white shadow-sm ring-1 ring-stone-200/70">
                      <div className="border-b border-stone-100 bg-stone-50 p-4 text-xs">
                        <p className="font-black text-stone-900">{selectedEmail.subject}</p>
                        <p className="mt-1 text-stone-600">
                          إلى: <strong dir="ltr">{selectedEmail.toEmail}</strong> • {formatDateAr(selectedEmail.createdAt, true)}
                        </p>
                        {selectedEmail.errorMessage && (
                          <p className="mt-1.5 rounded-lg bg-rose-50 px-2.5 py-1 font-bold text-rose-700">
                            خطأ الإرسال: {selectedEmail.errorMessage}
                          </p>
                        )}
                      </div>
                      {selectedEmail.html ? (
                        <iframe
                          title={`email-${selectedEmail.id}`}
                          sandbox=""
                          srcDoc={selectedEmail.html}
                          className="h-[520px] w-full bg-white"
                        />
                      ) : (
                        <pre className="whitespace-pre-wrap p-5 text-xs text-stone-700">{selectedEmail.textBody}</pre>
                      )}
                    </div>
                  ) : (
                    <div className="flex h-64 items-center justify-center rounded-3xl border-2 border-dashed border-stone-200 text-sm font-bold text-stone-400">
                      اختر إيميلاً لمعاينة محتواه
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* SETTINGS */}
          {tab === "settings" && (
            <div className="grid gap-6 lg:grid-cols-2">
              <form onSubmit={saveSettings} className="space-y-4 rounded-3xl bg-white p-6 shadow-sm ring-1 ring-stone-200/70">
                <h2 className="font-display text-lg font-black text-stone-900">إعدادات المتجر</h2>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="sm:col-span-2">
                    <label className="mb-1 block text-xs font-black text-stone-600">اسم المتجر</label>
                    <input value={settingsForm.storeName} onChange={(e) => setSettingsForm({ ...settingsForm, storeName: e.target.value })} className={inputCls} />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-black text-stone-600">رقم الهاتف للعرض</label>
                    <input dir="ltr" value={settingsForm.phoneDisplay} onChange={(e) => setSettingsForm({ ...settingsForm, phoneDisplay: e.target.value })} className={`${inputCls} text-left`} />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-black text-stone-600">رقم واتساب (بدون +)</label>
                    <input dir="ltr" value={settingsForm.whatsapp} onChange={(e) => setSettingsForm({ ...settingsForm, whatsapp: e.target.value })} className={`${inputCls} text-left`} />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-black text-stone-600">رقم CliQ كليك</label>
                    <input dir="ltr" value={settingsForm.cliqNumber} onChange={(e) => setSettingsForm({ ...settingsForm, cliqNumber: e.target.value })} className={`${inputCls} text-left`} />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-black text-stone-600">رسوم التوصيل الثابتة (د.أ)</label>
                    <input type="number" step="0.01" min="0" value={settingsForm.shippingFee} onChange={(e) => setSettingsForm({ ...settingsForm, shippingFee: Number(e.target.value) })} className={inputCls} />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-black text-stone-600">بريد التواصل الظاهر</label>
                    <input type="email" dir="ltr" value={settingsForm.contactEmail} onChange={(e) => setSettingsForm({ ...settingsForm, contactEmail: e.target.value })} className={`${inputCls} text-left`} />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-black text-stone-600">بريد إشعارات الطلبات الجديدة</label>
                    <input type="email" dir="ltr" value={settingsForm.adminNotifyEmail || ""} onChange={(e) => setSettingsForm({ ...settingsForm, adminNotifyEmail: e.target.value })} className={`${inputCls} text-left`} />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="mb-1 block text-xs font-black text-stone-600">شريط الإعلان العلوي</label>
                    <input value={settingsForm.announcement} onChange={(e) => setSettingsForm({ ...settingsForm, announcement: e.target.value })} className={inputCls} />
                  </div>
                  <label className="flex cursor-pointer items-center gap-2 text-xs font-black text-stone-700 sm:col-span-2">
                    <input
                      type="checkbox"
                      checked={settingsForm.showWhatsappFloat}
                      onChange={(e) => setSettingsForm({ ...settingsForm, showWhatsappFloat: e.target.checked })}
                      className="h-4 w-4 accent-amber-500"
                    />
                    إظهار زر واتساب العائم للاستفسارات السريعة (الطلبات تبقى عبر الموقع فقط)
                  </label>
                </div>
                <button disabled={savingSettings} className="rounded-xl bg-[#1c1410] px-7 py-3 text-sm font-black text-white shadow hover:bg-amber-500 disabled:opacity-60">
                  {savingSettings ? "جارٍ الحفظ..." : "حفظ إعدادات المتجر"}
                </button>
              </form>

              <div className="space-y-6">
                {/* Resend status & test */}
                <div className="space-y-3 rounded-3xl bg-white p-6 shadow-sm ring-1 ring-stone-200/70">
                  <div className="flex items-center justify-between">
                    <h2 className="font-display text-lg font-black text-stone-900">خدمة البريد (Resend)</h2>
                    <span className={`rounded-full px-3 py-1 text-xs font-black ${emailLive ? "bg-emerald-100 text-emerald-700" : "bg-amber-100 text-amber-800"}`}>
                      {emailLive ? "متصل ومفعّل" : "وضع المعاينة"}
                    </span>
                  </div>
                  <p className="text-xs leading-6 text-stone-500">
                    عنوان المرسل: <code className="rounded bg-stone-100 px-1.5 py-0.5 text-stone-800" dir="ltr">{emailFrom}</code>
                  </p>
                  {!emailLive && (
                    <p className="rounded-xl bg-amber-50 p-3 text-xs leading-6 text-amber-900">
                      لتفعيل الإرسال الحقيقي: أنشئ حساباً مجانياً على <strong>resend.com</strong>، أضف <code>RESEND_API_KEY</code> و <code>EMAIL_FROM</code> في متغيرات البيئة (<code>.env</code> أو إعدادات الاستضافة)، ثم أعد تشغيل الخادم.
                    </p>
                  )}
                  <form onSubmit={sendTestEmail} className="flex gap-2 pt-1">
                    <input type="email" required dir="ltr" value={testEmailTo} onChange={(e) => setTestEmailTo(e.target.value)} placeholder="test@example.com" className={`${inputCls} flex-1 text-left`} />
                    <button disabled={sendingTest} className="shrink-0 rounded-xl bg-amber-500 px-4 py-2.5 text-xs font-black text-[#1c1410] hover:bg-amber-400 disabled:opacity-60">
                      {sendingTest ? "جارٍ..." : "إرسال اختبار"}
                    </button>
                  </form>
                </div>

                {/* Admin account */}
                <form onSubmit={saveAdminAccount} className="space-y-3 rounded-3xl bg-white p-6 shadow-sm ring-1 ring-stone-200/70">
                  <h2 className="font-display text-lg font-black text-stone-900">بيانات حساب الإدارة</h2>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block text-xs font-black text-stone-600">الاسم</label>
                      <input required value={adminAccount.name} onChange={(e) => setAdminAccount({ ...adminAccount, name: e.target.value })} className={inputCls} />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-black text-stone-600">البريد الإلكتروني للدخول</label>
                      <input type="email" required dir="ltr" value={adminAccount.email} onChange={(e) => setAdminAccount({ ...adminAccount, email: e.target.value })} className={`${inputCls} text-left`} />
                    </div>
                  </div>
                  <button disabled={savingAccount} className="rounded-xl bg-stone-900 px-5 py-2.5 text-xs font-black text-white hover:bg-amber-500 disabled:opacity-60">
                    {savingAccount ? "جارٍ الحفظ..." : "تحديث الحساب"}
                  </button>
                </form>

                {/* Change password */}
                <form onSubmit={saveAdminPassword} className={`space-y-3 rounded-3xl bg-white p-6 shadow-sm ring-1 ${user.mustChangePassword ? "ring-rose-300" : "ring-stone-200/70"}`}>
                  <h2 className="font-display flex items-center gap-2 text-lg font-black text-stone-900">
                    <Lock className="h-5 w-5 text-amber-500" /> تغيير كلمة مرور الإدارة
                  </h2>
                  <input type="password" required dir="ltr" value={pwForm.currentPassword} onChange={(e) => setPwForm({ ...pwForm, currentPassword: e.target.value })} placeholder="كلمة المرور الحالية" className={`${inputCls} text-left`} />
                  <div className="grid gap-3 sm:grid-cols-2">
                    <input type="password" required minLength={8} dir="ltr" value={pwForm.newPassword} onChange={(e) => setPwForm({ ...pwForm, newPassword: e.target.value })} placeholder="الجديدة (8+ أحرف)" className={`${inputCls} text-left`} />
                    <input type="password" required minLength={8} dir="ltr" value={pwForm.confirm} onChange={(e) => setPwForm({ ...pwForm, confirm: e.target.value })} placeholder="تأكيد الجديدة" className={`${inputCls} text-left`} />
                  </div>
                  <button disabled={savingPw} className="rounded-xl bg-rose-600 px-5 py-2.5 text-xs font-black text-white hover:bg-rose-700 disabled:opacity-60">
                    {savingPw ? "جارٍ التحديث..." : "تغيير كلمة المرور"}
                  </button>
                </form>
              </div>
            </div>
          )}
        </main>
      </div>

      {/* Modals */}
      {selectedOrder && (
        <OrderDetailModal
          order={selectedOrder}
          settings={settings}
          emailLive={emailLive}
          onClose={() => setSelectedOrder(null)}
          onUpdated={(updated) => {
            setSelectedOrder(updated);
            setOrders((prev) => prev.map((o) => (o.id === updated.id ? updated : o)));
            setStats((s) =>
              s
                ? {
                    ...s,
                    recentOrders: s.recentOrders.map((o) => (o.id === updated.id ? updated : o)),
                  }
                : s
            );
            loadStats();
          }}
          onDeleted={(id) => {
            setSelectedOrder(null);
            setOrders((prev) => prev.filter((o) => o.id !== id));
            loadStats();
          }}
          toast={toast}
        />
      )}

      {editingProduct !== null && (
        <ProductFormModal
          product={editingProduct === "new" ? null : editingProduct}
          categories={categories}
          onClose={() => setEditingProduct(null)}
          onSaved={() => {
            setEditingProduct(null);
            loadProducts();
            loadStats();
            refreshStore();
          }}
          toast={toast}
        />
      )}
    </div>
  );
}
