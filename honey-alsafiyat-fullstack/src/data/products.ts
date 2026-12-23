export type CategoryId = "honey" | "food" | "health" | "care";

export interface Category {
  id: CategoryId;
  name: string;
  short: string;
  desc: string;
  icon: string;
  color: string;
  bg: string;
}

export interface SizeOption {
  label: string;
  grams: number;
  price: number;
  oldPrice?: number;
}

export interface Product {
  id: string;
  name: string;
  category: CategoryId;
  image: string;
  desc: string;
  benefits: string[];
  sizes?: SizeOption[];
  price: number;
  oldPrice?: number;
  unit?: string;
  rating: number;
  reviews: number;
  badge?: string;
  badgeColor?: string;
  featured?: boolean;
  bestSeller?: boolean;
  inStock: boolean;
  active: boolean;
  sortOrder?: number;
}

export interface StoreSettings {
  storeName: string;
  whatsapp: string;
  phoneDisplay: string;
  cliqNumber: string;
  contactEmail: string;
  adminNotifyEmail?: string;
  shippingFee: number;
  announcement: string;
  showWhatsappFloat: boolean;
}

export interface User {
  id: number;
  name: string;
  email: string;
  phone: string;
  governorate: string;
  address: string;
  role: "customer" | "admin";
  emailVerified: boolean;
  mustChangePassword?: boolean;
  createdAt?: string;
}

export type OrderStatus = "pending" | "confirmed" | "preparing" | "shipping" | "delivered" | "cancelled";

export interface OrderItem {
  id?: number;
  productId: string;
  name: string;
  image: string;
  sizeLabel?: string | null;
  unitPrice: number;
  qty: number;
  lineTotal: number;
}

export interface OrderHistoryEntry {
  id: number;
  status: OrderStatus;
  note: string;
  emailSent: boolean;
  updatedBy: string;
  createdAt: string;
}

export interface Order {
  id: string;
  userId: number;
  name: string;
  email: string;
  phone: string;
  governorate: string;
  address: string;
  notes: string;
  paymentMethod: "cod" | "cliq";
  paymentStatus: "unpaid" | "paid";
  cliqReference: string;
  subtotal: number;
  shipping: number;
  total: number;
  status: OrderStatus;
  createdAt: string;
  updatedAt: string;
  items: OrderItem[];
  history: OrderHistoryEntry[];
}

export const CURRENCY = "د.أ";

export const DEFAULT_STORE_SETTINGS: StoreSettings = {
  storeName: "عسل ومناحل صفو الصافيات",
  whatsapp: "962798881965",
  phoneDisplay: "+962 7 9888 1965",
  cliqNumber: "0798881965",
  contactEmail: "aime1965us@yahoo.com",
  shippingFee: 3,
  announcement: "توصيل لجميع أنحاء الأردن برسوم ثابتة 3 دنانير — الدفع عند الاستلام أو CliQ",
  showWhatsappFloat: true,
};

export const ORDER_STATUS_INFO: Record<
  OrderStatus,
  { label: string; badgeCls: string; step: number }
> = {
  pending: { label: "قيد المراجعة", badgeCls: "bg-amber-100 text-amber-800 ring-amber-200", step: 0 },
  confirmed: { label: "تم التأكيد", badgeCls: "bg-sky-100 text-sky-800 ring-sky-200", step: 1 },
  preparing: { label: "قيد التجهيز", badgeCls: "bg-purple-100 text-purple-800 ring-purple-200", step: 2 },
  shipping: { label: "قيد التوصيل", badgeCls: "bg-orange-100 text-orange-800 ring-orange-200", step: 3 },
  delivered: { label: "تم التوصيل", badgeCls: "bg-emerald-100 text-emerald-800 ring-emerald-200", step: 4 },
  cancelled: { label: "ملغي", badgeCls: "bg-rose-100 text-rose-700 ring-rose-200", step: -1 },
};

export const ORDER_STEPS: { key: OrderStatus; label: string }[] = [
  { key: "pending", label: "تم الاستلام" },
  { key: "confirmed", label: "تم التأكيد" },
  { key: "preparing", label: "قيد التجهيز" },
  { key: "shipping", label: "قيد التوصيل" },
  { key: "delivered", label: "تم التوصيل" },
];

export const BADGE_COLORS = [
  { label: "ذهبي", value: "bg-amber-500" },
  { label: "بنفسجي", value: "bg-purple-600" },
  { label: "أزرق", value: "bg-sky-500" },
  { label: "أخضر", value: "bg-emerald-500" },
  { label: "وردي", value: "bg-rose-500" },
  { label: "نيلي", value: "bg-indigo-500" },
  { label: "داكن", value: "bg-stone-800" },
];

export const GOVERNORATES = [
  "عمّان",
  "الزرقاء",
  "إربد",
  "الرصيفة",
  "السلط",
  "مادبا",
  "الكرك",
  "معان",
  "العقبة",
  "جرش",
  "عجلون",
  "المفرق",
  "الطفيلة",
  "البتراء / وادي موسى",
];

export const TESTIMONIALS = [
  {
    name: "أحمد",
    area: "عمّان",
    text: "جربت عسل السدر وكان الطعم ممتاز والتغليف مرتب. تجربة جميلة وسأكرر الطلب.",
    rating: 5,
    product: "عسل سدر",
  },
  {
    name: "ريم",
    area: "إربد",
    text: "العسل طعمه طبيعي وواضح، والتغليف مرتب والتجربة كانت ممتازة من أول طلب.",
    rating: 5,
    product: "عسل جبلي",
  },
  {
    name: "سارة",
    area: "الزرقاء",
    text: "جودة واضحة من أول تجربة، وخصوصاً العسل الكريمي. الطلب وصل مرتب والمنتجات ممتازة.",
    rating: 5,
    product: "عسل كريمي",
  },
  {
    name: "محمد",
    area: "العقبة",
    text: "طلبت زيت ماجيك للشعر والصابونة العلاجية، التوصيل كان سريع والتعامل راقي.",
    rating: 5,
    product: "زيت ماجيك",
  },
];

export function buildFaqs(settings: StoreSettings) {
  return [
    {
      q: "كم تكلفة التوصيل؟",
      a: `رسوم التوصيل ثابتة بقيمة ${formatPrice(settings.shippingFee)} لجميع أنحاء الأردن.`,
    },
    {
      q: "هل التوصيل متاح لكل المحافظات؟",
      a: "نعم، التوصيل متاح لجميع أنحاء الأردن خلال 1-3 أيام عمل حسب المحافظة.",
    },
    {
      q: "ما طرق الدفع المتاحة؟",
      a: `الدفع عند الاستلام نقداً، أو عبر CliQ على رقم الهاتف ${settings.cliqNumber} مع كتابة رقم الطلب أو مرجع التحويل عند الطلب.`,
    },
    {
      q: "كيف أطلب وأتابع طلبي؟",
      a: "أنشئ حساباً بسهولة وأكّد بريدك الإلكتروني عبر الكود المؤقت، ثم أضف منتجاتك وأتمم الطلب مباشرة من الموقع. سيصلك تأكيد وكل تحديث على حالة الطلب عبر بريدك الإلكتروني ومن صفحة «حسابي».",
    },
    {
      q: "كيف أعرف الأحجام والأسعار؟",
      a: "كل منتج يحتوي على الأحجام المتوفرة وأسعارها داخل بطاقة وصفحة المنتج — اختر الحجم المناسب قبل الإضافة للسلة.",
    },
    {
      q: "هل يمكنني إلغاء طلبي بعد إرساله؟",
      a: "نعم، يمكنك إلغاء الطلب مباشرة من صفحة «حسابي» طالما حالته لا تزال «قيد المراجعة». بعد تأكيده تواصل معنا عبر صفحة تواصل معنا.",
    },
    {
      q: "هل العسل طبيعي 100%؟",
      a: "نعم، جميع أنواع العسل لدينا طبيعية من مناحلنا ومناحل موثوقة، بدون إضافات أو تسخين مفرط.",
    },
  ];
}

export function roundMoney(n: number): number {
  return Math.round(Number(n) * 100) / 100;
}

export function formatAmount(n: number): string {
  const v = roundMoney(n);
  return Number.isInteger(v) ? String(v) : String(Number(v.toFixed(2)));
}

export function formatPrice(n: number): string {
  return `${formatAmount(n)} ${CURRENCY}`;
}

export function countProductsAr(n: number): string {
  if (n === 1) return "منتج واحد";
  if (n === 2) return "منتجان";
  if (n >= 3 && n <= 10) return `${n} منتجات`;
  return `${n} منتجاً`;
}

export function normalizeImgUrl(url: string): string {
  if (!url) return "/images/437A0431-professional.jpg";
  if (url.startsWith("./images/")) return "/" + url.slice(2);
  return url;
}

export function formatDateAr(iso: string | undefined, withTime = false): string {
  if (!iso) return "";
  const normalized = iso.includes("T") ? iso : iso.replace(" ", "T") + "Z";
  const d = new Date(normalized);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("ar-JO", {
    year: "numeric",
    month: "short",
    day: "numeric",
    ...(withTime ? { hour: "2-digit", minute: "2-digit" } : {}),
  });
}

export function priceRange(p: Product): string {
  if (!p.sizes || p.sizes.length === 0) return formatPrice(p.price);
  const min = Math.min(...p.sizes.map((s) => s.price));
  const max = Math.max(...p.sizes.map((s) => s.price));
  if (min === max) return formatPrice(min);
  return `من ${formatAmount(min)} إلى ${formatPrice(max)}`;
}

export function relatedProducts(products: Product[], id: string, n = 4): Product[] {
  const p = products.find((x) => x.id === id);
  if (!p) return [];
  const same = products.filter((x) => x.id !== id && x.category === p.category && x.inStock);
  const rest = products.filter((x) => x.id !== id && x.category !== p.category && x.inStock);
  return [...same, ...rest].slice(0, n);
}
