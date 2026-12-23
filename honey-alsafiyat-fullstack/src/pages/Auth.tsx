import { useEffect, useState } from "react";
import {
  Mail, Lock, User as UserIcon, Phone, ShieldCheck, ArrowRight,
  KeyRound, RefreshCw, Eye, EyeOff, CheckCircle2, Info, ChevronDown,
} from "lucide-react";
import { GOVERNORATES, type User } from "../data/products";
import { api, ApiError } from "../lib/api";
import { useStore } from "../store/StoreContext";
import { Logo } from "../components/layout";

type Mode = "login" | "register" | "verify" | "forgot" | "reset";

const inputCls =
  "w-full rounded-2xl border-2 border-stone-100 bg-stone-50/70 px-4 py-3 text-[15px] font-medium outline-none transition focus:border-amber-400 focus:bg-white";

export default function AuthPage({ adminPortal = false }: { adminPortal?: boolean }) {
  const { page, go, setSession, postLoginPage, setPostLoginPage, toast, user, emailLive } = useStore();
  const [mode, setMode] = useState<Mode>(!adminPortal && page === "register" ? "register" : "login");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");
  const [showPass, setShowPass] = useState(false);

  // Login
  const [loginEmail, setLoginEmail] = useState("");
  const [loginPass, setLoginPass] = useState("");

  // Register
  const [reg, setReg] = useState({ name: "", email: "", phone: "", governorate: "عمّان", address: "", password: "" });

  // OTP / Reset
  const [otpEmail, setOtpEmail] = useState("");
  const [otpCode, setOtpCode] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [cooldown, setCooldown] = useState(0);
  const [devOtp, setDevOtp] = useState("");

  useEffect(() => {
    if (!adminPortal && page === "register") setMode("register");
    else if (!adminPortal && page === "login" && mode === "register") setMode("login");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, adminPortal]);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setInterval(() => setCooldown((c) => Math.max(0, c - 1)), 1000);
    return () => clearInterval(t);
  }, [cooldown]);

  useEffect(() => {
    if (user && !adminPortal) {
      const dest = postLoginPage || (user.role === "admin" ? "admin" : "account");
      setPostLoginPage(null);
      go(dest);
    }
  }, [user, adminPortal, postLoginPage, setPostLoginPage, go]);

  const finishAuth = (token: string, u: User) => {
    setSession(token, u);
    toast(`أهلاً بك يا ${u.name}!`);
    if (adminPortal) {
      if (u.role !== "admin") {
        setError("هذا الحساب ليس حساب إدارة. يمكنك استخدامه كعميل من المتجر.");
        go("account");
        return;
      }
      go("admin");
      return;
    }
    const dest = postLoginPage || (u.role === "admin" ? "admin" : "account");
    setPostLoginPage(null);
    go(dest);
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setInfo("");
    setBusy(true);
    try {
      const res = await api<{ token: string; user: User }>("/api/auth/login", {
        body: { email: loginEmail, password: loginPass },
      });
      finishAuth(res.token, res.user);
    } catch (err) {
      if (err instanceof ApiError && err.data?.requiresVerification) {
        const em = String(err.data.email || loginEmail);
        setOtpEmail(em);
        setMode("verify");
        setInfo("حسابك بانتظار التفعيل. اضغط «إعادة إرسال الرمز» للحصول على كود جديد.");
      } else {
        setError(err instanceof Error ? err.message : "فشل تسجيل الدخول");
      }
    } finally {
      setBusy(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setInfo("");
    setDevOtp("");
    setBusy(true);
    try {
      const res = await api<{
        email: string;
        cooldown?: number;
        devOtp?: string;
        message: string;
      }>("/api/auth/register", { body: reg });
      setOtpEmail(res.email);
      setOtpCode("");
      setCooldown(res.cooldown ?? 60);
      if (res.devOtp) setDevOtp(res.devOtp);
      setInfo(res.message);
      setMode("verify");
      toast("تم إرسال كود التحقق", `تحقق من بريدك ${res.email}`);
    } catch (err) {
      if (err instanceof ApiError && err.data?.requiresVerification && err.data?.email) {
        setOtpEmail(String(err.data.email));
        setCooldown(Number(err.data.cooldown || 0));
        setMode("verify");
        setInfo(err.message);
      } else {
        setError(err instanceof Error ? err.message : "تعذّر إنشاء الحساب");
      }
    } finally {
      setBusy(false);
    }
  };

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      const res = await api<{ token: string; user: User }>("/api/auth/verify-otp", {
        body: { email: otpEmail, code: otpCode },
      });
      setDevOtp("");
      finishAuth(res.token, res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : "رمز التحقق غير صحيح");
    } finally {
      setBusy(false);
    }
  };

  const handleResend = async (purpose: "verify_email" | "reset_password") => {
    setError("");
    setInfo("");
    setBusy(true);
    try {
      const res = await api<{ cooldown?: number; devOtp?: string; message: string }>("/api/auth/resend-otp", {
        body: { email: otpEmail, purpose },
      });
      setCooldown(res.cooldown ?? 60);
      if (res.devOtp) setDevOtp(res.devOtp);
      setInfo(res.message);
      toast("تم إرسال رمز جديد");
    } catch (err) {
      if (err instanceof ApiError && err.data?.cooldown) {
        setCooldown(Number(err.data.cooldown));
      }
      setError(err instanceof Error ? err.message : "تعذّر إعادة الإرسال");
    } finally {
      setBusy(false);
    }
  };

  const handleForgot = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setInfo("");
    setDevOtp("");
    setBusy(true);
    try {
      const res = await api<{ cooldown?: number; devOtp?: string; message: string }>("/api/auth/forgot-password", {
        body: { email: otpEmail },
      });
      setCooldown(res.cooldown ?? 60);
      if (res.devOtp) setDevOtp(res.devOtp);
      setInfo(res.message);
      setMode("reset");
    } catch (err) {
      setError(err instanceof Error ? err.message : "تعذّر إرسال الرمز");
    } finally {
      setBusy(false);
    }
  };

  const handleReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      const res = await api<{ message: string }>("/api/auth/reset-password", {
        body: { email: otpEmail, code: otpCode, newPassword },
      });
      setDevOtp("");
      setLoginEmail(otpEmail);
      setLoginPass("");
      setNewPassword("");
      setOtpCode("");
      setInfo(res.message);
      setMode("login");
      toast("تم تحديث كلمة المرور", "يمكنك تسجيل الدخول الآن");
    } catch (err) {
      setError(err instanceof Error ? err.message : "تعذّر إعادة تعيين كلمة المرور");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="honeycomb-bg flex min-h-[calc(100vh-80px)] items-center justify-center bg-gradient-to-b from-amber-50/70 to-[#fffdf7] px-4 py-12">
      <div className="anim-pop w-full max-w-lg overflow-hidden rounded-[2rem] bg-white shadow-2xl shadow-amber-200/50 ring-1 ring-amber-100">
        {/* Top dark header */}
        <div className="honeycomb-bg-dark bg-[#1c1410] px-7 py-6 text-white">
          <div className="flex items-center justify-between">
            <Logo dark />
            {adminPortal ? (
              <span className="flex items-center gap-1.5 rounded-full bg-amber-500/20 px-3 py-1 text-xs font-black text-amber-300 ring-1 ring-amber-400/30">
                <ShieldCheck className="h-3.5 w-3.5" /> بوابة الإدارة
              </span>
            ) : (
              <button onClick={() => go("home")} className="flex items-center gap-1 text-xs font-bold text-stone-300 hover:text-amber-300">
                <ArrowRight className="h-4 w-4" /> المتجر
              </button>
            )}
          </div>
          {postLoginPage === "checkout" && !adminPortal && (
            <div className="mt-4 rounded-xl bg-amber-500/15 px-4 py-2.5 text-xs font-bold text-amber-200 ring-1 ring-amber-400/30">
              سجّل دخولك أو أنشئ حساباً موثّقاً بالإيميل لإتمام طلبك واستلام تحديثاته.
            </div>
          )}
        </div>

        <div className="p-7 sm:p-8">
          {!adminPortal && (mode === "login" || mode === "register") && (
            <div className="mb-6 grid grid-cols-2 rounded-2xl bg-stone-100 p-1">
              <button
                type="button"
                onClick={() => { setMode("login"); setError(""); setInfo(""); }}
                className={`rounded-xl py-2.5 text-sm font-black transition ${mode === "login" ? "bg-white text-stone-900 shadow" : "text-stone-500 hover:text-stone-700"}`}
              >
                تسجيل الدخول
              </button>
              <button
                type="button"
                onClick={() => { setMode("register"); setError(""); setInfo(""); }}
                className={`rounded-xl py-2.5 text-sm font-black transition ${mode === "register" ? "bg-white text-stone-900 shadow" : "text-stone-500 hover:text-stone-700"}`}
              >
                إنشاء حساب عميل
              </button>
            </div>
          )}

          {error && (
            <div className="mb-4 rounded-2xl bg-rose-50 px-4 py-3 text-sm font-bold text-rose-700 ring-1 ring-rose-200">
              {error}
            </div>
          )}
          {info && (
            <div className="mb-4 flex items-start gap-2 rounded-2xl bg-emerald-50 px-4 py-3 text-sm font-bold text-emerald-800 ring-1 ring-emerald-200">
              <CheckCircle2 className="mt-0.5 h-4.5 w-4.5 shrink-0 text-emerald-600" />
              <span>{info}</span>
            </div>
          )}

          {devOtp && !emailLive && (mode === "verify" || mode === "reset") && (
            <div className="mb-5 rounded-2xl border-2 border-dashed border-amber-400 bg-amber-50 p-4 text-center">
              <p className="flex items-center justify-center gap-1.5 text-xs font-black text-amber-800">
                <Info className="h-4 w-4" /> وضع المعاينة التجريبي (قبل إضافة مفتاح Resend)
              </p>
              <p className="mt-1 text-xs text-stone-600">رمز التحقق المؤقت الخاص بك للتجربة:</p>
              <p className="font-display mt-1.5 text-3xl font-black tracking-[0.35em] text-stone-900" dir="ltr">
                {devOtp}
              </p>
              <button
                type="button"
                onClick={() => setOtpCode(devOtp)}
                className="mt-2 text-xs font-black text-amber-700 underline hover:text-amber-900"
              >
                تعبئة الرمز تلقائياً
              </button>
            </div>
          )}

          {mode === "login" && (
            <form onSubmit={handleLogin} className="space-y-4">
              {adminPortal && (
                <div className="mb-2 text-center">
                  <h1 className="font-display text-2xl font-black text-stone-900">تسجيل دخول الإدارة</h1>
                  <p className="mt-1 text-sm text-stone-500">أدخل بريد وكلمة مرور حساب الإدارة للتحكم بالمتجر والطلبات</p>
                </div>
              )}
              <div>
                <label className="mb-1.5 block text-[13px] font-black text-stone-700">البريد الإلكتروني</label>
                <div className="relative">
                  <Mail className="pointer-events-none absolute right-3.5 top-1/2 h-4.5 w-4.5 -translate-y-1/2 text-stone-400" />
                  <input
                    type="email"
                    required
                    dir="ltr"
                    value={loginEmail}
                    onChange={(e) => setLoginEmail(e.target.value)}
                    placeholder="name@example.com"
                    className={`${inputCls} pr-10 text-left`}
                  />
                </div>
              </div>
              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <label className="text-[13px] font-black text-stone-700">كلمة المرور</label>
                  <button
                    type="button"
                    onClick={() => { setOtpEmail(loginEmail); setMode("forgot"); setError(""); setInfo(""); }}
                    className="text-xs font-bold text-amber-700 hover:underline"
                  >
                    نسيت كلمة المرور؟
                  </button>
                </div>
                <div className="relative">
                  <Lock className="pointer-events-none absolute right-3.5 top-1/2 h-4.5 w-4.5 -translate-y-1/2 text-stone-400" />
                  <input
                    type={showPass ? "text" : "password"}
                    required
                    dir="ltr"
                    value={loginPass}
                    onChange={(e) => setLoginPass(e.target.value)}
                    placeholder="••••••••"
                    className={`${inputCls} pl-10 pr-10 text-left`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPass((v) => !v)}
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-600"
                    aria-label={showPass ? "إخفاء" : "إظهار"}
                  >
                    {showPass ? <EyeOff className="h-4.5 w-4.5" /> : <Eye className="h-4.5 w-4.5" />}
                  </button>
                </div>
              </div>
              <button
                disabled={busy}
                className="w-full rounded-2xl bg-[#1c1410] py-4 text-[15px] font-black text-white shadow-xl transition hover:bg-amber-500 disabled:opacity-60"
              >
                {busy ? "جارٍ الدخول..." : adminPortal ? "دخول لوحة الإدارة" : "تسجيل الدخول"}
              </button>
              {adminPortal ? (
                <button
                  type="button"
                  onClick={() => go("home")}
                  className="block w-full text-center text-xs font-bold text-stone-500 hover:text-amber-700"
                >
                  ← العودة إلى المتجر
                </button>
              ) : (
                <p className="text-center text-xs text-stone-500">
                  يمكن للعملاء والإدارة الدخول من نفس النموذج، أو عبر{" "}
                  <button type="button" onClick={() => go("admin")} className="font-black text-amber-700 hover:underline">
                    بوابة الإدارة
                  </button>
                </p>
              )}
            </form>
          )}

          {mode === "register" && !adminPortal && (
            <form onSubmit={handleRegister} className="space-y-3.5">
              <div>
                <label className="mb-1 block text-[13px] font-black text-stone-700">الاسم الكامل *</label>
                <div className="relative">
                  <UserIcon className="pointer-events-none absolute right-3.5 top-1/2 h-4.5 w-4.5 -translate-y-1/2 text-stone-400" />
                  <input
                    required
                    value={reg.name}
                    onChange={(e) => setReg({ ...reg, name: e.target.value })}
                    placeholder="مثال: أحمد محمد"
                    className={`${inputCls} pr-10`}
                  />
                </div>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-[13px] font-black text-stone-700">البريد الإلكتروني *</label>
                  <input
                    type="email"
                    required
                    dir="ltr"
                    value={reg.email}
                    onChange={(e) => setReg({ ...reg, email: e.target.value })}
                    placeholder="name@example.com"
                    className={`${inputCls} text-left`}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[13px] font-black text-stone-700">رقم الهاتف *</label>
                  <div className="relative">
                    <Phone className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
                    <input
                      type="tel"
                      required
                      dir="ltr"
                      value={reg.phone}
                      onChange={(e) => setReg({ ...reg, phone: e.target.value })}
                      placeholder="07XXXXXXXX"
                      className={`${inputCls} pr-9 text-left`}
                    />
                  </div>
                </div>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-[13px] font-black text-stone-700">المحافظة</label>
                  <div className="relative">
                    <select
                      value={reg.governorate}
                      onChange={(e) => setReg({ ...reg, governorate: e.target.value })}
                      className={`${inputCls} appearance-none pl-9`}
                    >
                      {GOVERNORATES.map((g) => <option key={g} value={g}>{g}</option>)}
                    </select>
                    <ChevronDown className="pointer-events-none absolute left-3 top-1/2 h-4.5 w-4.5 -translate-y-1/2 text-stone-400" />
                  </div>
                </div>
                <div>
                  <label className="mb-1 block text-[13px] font-black text-stone-700">العنوان (اختياري)</label>
                  <input
                    value={reg.address}
                    onChange={(e) => setReg({ ...reg, address: e.target.value })}
                    placeholder="المنطقة، الشارع..."
                    className={inputCls}
                  />
                </div>
              </div>
              <div>
                <label className="mb-1 block text-[13px] font-black text-stone-700">كلمة المرور * (8 أحرف على الأقل)</label>
                <div className="relative">
                  <input
                    type={showPass ? "text" : "password"}
                    required
                    minLength={8}
                    dir="ltr"
                    value={reg.password}
                    onChange={(e) => setReg({ ...reg, password: e.target.value })}
                    placeholder="••••••••"
                    className={`${inputCls} pl-10 text-left`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPass((v) => !v)}
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-stone-400"
                  >
                    {showPass ? <EyeOff className="h-4.5 w-4.5" /> : <Eye className="h-4.5 w-4.5" />}
                  </button>
                </div>
              </div>
              <button
                disabled={busy}
                className="w-full rounded-2xl bg-amber-500 py-4 text-[15px] font-black text-white shadow-xl transition hover:bg-amber-600 disabled:opacity-60"
              >
                {busy ? "جارٍ إرسال كود التحقق..." : "إنشاء الحساب وإرسال كود التحقق"}
              </button>
              <p className="text-center text-xs text-stone-500">
                سنرسل رمزاً مؤقتاً مكوّناً من 6 أرقام إلى بريدك الإلكتروني لتأكيد حسابك.
              </p>
            </form>
          )}

          {mode === "verify" && (
            <form onSubmit={handleVerify} className="space-y-4 text-center">
              <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-amber-100 text-amber-600">
                <KeyRound className="h-8 w-8" />
              </span>
              <h2 className="font-display text-2xl font-black text-stone-900">تأكيد البريد الإلكتروني</h2>
              <p className="text-sm text-stone-500">
                أدخل الرمز المؤقت (6 أرقام) المرسل إلى{" "}
                <strong className="text-stone-800" dir="ltr">{otpEmail}</strong>
              </p>
              <input
                type="text"
                inputMode="numeric"
                maxLength={6}
                required
                dir="ltr"
                value={otpCode}
                onChange={(e) => setOtpCode(e.target.value.replace(/[^\d٠-٩]/g, ""))}
                placeholder="000000"
                className="font-display w-full rounded-2xl border-2 border-amber-300 bg-amber-50/40 py-4 text-center text-3xl font-black tracking-[0.45em] outline-none focus:border-amber-500 focus:bg-white"
              />
              <button
                disabled={busy || otpCode.length < 6}
                className="w-full rounded-2xl bg-[#1c1410] py-4 text-[15px] font-black text-white shadow-xl transition hover:bg-amber-500 disabled:opacity-60"
              >
                {busy ? "جارٍ التحقق..." : "تأكيد الكود والدخول"}
              </button>
              <div className="flex items-center justify-between pt-2 text-xs font-bold">
                <button
                  type="button"
                  disabled={busy || cooldown > 0}
                  onClick={() => handleResend("verify_email")}
                  className="flex items-center gap-1 text-amber-700 hover:underline disabled:text-stone-400"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  {cooldown > 0 ? `إعادة الإرسال بعد ${cooldown}ث` : "إعادة إرسال الرمز"}
                </button>
                <button type="button" onClick={() => { setMode("login"); setError(""); setInfo(""); }} className="text-stone-500 hover:text-stone-800">
                  العودة للدخول
                </button>
              </div>
            </form>
          )}

          {mode === "forgot" && (
            <form onSubmit={handleForgot} className="space-y-4">
              <div className="text-center">
                <h2 className="font-display text-2xl font-black text-stone-900">استعادة كلمة المرور</h2>
                <p className="mt-1 text-sm text-stone-500">أدخل بريدك الإلكتروني وسنرسل لك كوداً مؤقتاً</p>
              </div>
              <input
                type="email"
                required
                dir="ltr"
                value={otpEmail}
                onChange={(e) => setOtpEmail(e.target.value)}
                placeholder="name@example.com"
                className={`${inputCls} text-left`}
              />
              <button disabled={busy} className="w-full rounded-2xl bg-[#1c1410] py-4 text-[15px] font-black text-white shadow-xl hover:bg-amber-500 disabled:opacity-60">
                {busy ? "جارٍ الإرسال..." : "إرسال كود الاستعادة"}
              </button>
              <button type="button" onClick={() => { setMode("login"); setError(""); setInfo(""); }} className="block w-full text-center text-xs font-bold text-stone-500 hover:text-stone-800">
                العودة لتسجيل الدخول
              </button>
            </form>
          )}

          {mode === "reset" && (
            <form onSubmit={handleReset} className="space-y-4">
              <div className="text-center">
                <h2 className="font-display text-2xl font-black text-stone-900">تعيين كلمة مرور جديدة</h2>
                <p className="mt-1 text-sm text-stone-500">أدخل الكود المرسل إلى <strong dir="ltr">{otpEmail}</strong></p>
              </div>
              <input
                type="text"
                inputMode="numeric"
                maxLength={6}
                required
                dir="ltr"
                value={otpCode}
                onChange={(e) => setOtpCode(e.target.value.replace(/[^\d٠-٩]/g, ""))}
                placeholder="رمز التحقق (6 أرقام)"
                className="font-display w-full rounded-2xl border-2 border-amber-300 bg-amber-50/40 py-3.5 text-center text-2xl font-black tracking-[0.35em] outline-none focus:border-amber-500"
              />
              <input
                type="password"
                required
                minLength={8}
                dir="ltr"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="كلمة المرور الجديدة (8 أحرف فأكثر)"
                className={`${inputCls} text-left`}
              />
              <button disabled={busy} className="w-full rounded-2xl bg-amber-500 py-4 text-[15px] font-black text-white shadow-xl hover:bg-amber-600 disabled:opacity-60">
                {busy ? "جارٍ الحفظ..." : "حفظ كلمة المرور الجديدة"}
              </button>
              <div className="flex items-center justify-between text-xs font-bold">
                <button
                  type="button"
                  disabled={busy || cooldown > 0}
                  onClick={() => handleResend("reset_password")}
                  className="text-amber-700 hover:underline disabled:text-stone-400"
                >
                  {cooldown > 0 ? `إعادة الإرسال بعد ${cooldown}ث` : "إعادة إرسال الكود"}
                </button>
                <button type="button" onClick={() => setMode("login")} className="text-stone-500">إلغاء</button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
