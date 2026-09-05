import { useState, type FormEvent } from "react";
import { Navigate, Link } from "react-router-dom";
import {
  AlertCircle,
  Eye,
  EyeOff,
  Factory,
  Loader2,
  Lock,
  Mail,
  Phone,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import logo from "../assets/playstore_rounded.png";
import loginHero from "../assets/login-hero.jpg";

export default function LoginPage() {
  const { user, loading, login } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  if (!loading && user) return <Navigate to="/" replace />;

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      await login(email.trim(), password);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Login failed");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="font-jakarta min-h-screen flex bg-white">
      <aside className="hidden lg:flex lg:w-[52%] relative overflow-hidden min-h-screen">
        <img
          src={loginHero}
          alt="Foundary manufacturing floor"
          className="absolute inset-0 w-full h-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#0f2240]/90 via-[#1b365d]/45 to-[#1b365d]/25" />

        <div className="relative z-10 flex flex-col justify-between w-full p-10 xl:p-14 text-white">
          <div className="flex items-center gap-3">
            <img
              src={logo}
              alt="File Free Foundary"
              className="w-11 h-11 rounded-xl object-cover ring-2 ring-white/30 shadow-md"
            />
            <div>
              <p className="text-lg font-black tracking-tight leading-none">File Free</p>
              <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-sky-200 mt-1">
                Foundary
              </p>
            </div>
          </div>

          <div className="max-w-lg">
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-white/10 border border-white/15 text-[11px] font-bold uppercase tracking-wider mb-5">
              <Factory size={13} />
              Organization workspace
            </div>
            <h1 className="text-4xl xl:text-5xl font-black tracking-tight leading-[1.12]">
              Cast with clarity.
              <span className="block text-sky-200 mt-1">Operate with control.</span>
            </h1>
            <p className="mt-4 text-sm font-semibold text-white/75 leading-relaxed max-w-md">
              Sign in with the admin email provisioned for your organization.
            </p>
          </div>

          <p className="text-[11px] font-bold text-white/50">Powered by MSG Technologies</p>
        </div>
      </aside>

      <main className="relative flex-1 flex items-center justify-center px-6 py-8 sm:px-12 overflow-hidden min-h-screen">
        <div className="absolute inset-0 bg-gradient-to-br from-[#eef3f9] via-white to-[#f7f9fc]" />
        <div className="absolute top-0 right-0 w-80 h-80 bg-[#1b365d]/[0.05] rounded-full blur-3xl -translate-y-1/3 translate-x-1/4" />

        <div className="relative z-10 w-full max-w-[520px]">
          <div className="mb-9">
            <div className="flex items-center gap-3.5 mb-7 lg:hidden">
              <img
                src={logo}
                alt="File Free Foundary"
                className="w-12 h-12 rounded-xl object-cover border border-[#1b365d]/25 shadow-[0_4px_14px_rgba(27,54,93,0.12)]"
              />
              <div>
                <p className="text-lg font-black text-[#1b365d] tracking-tight leading-none">
                  File Free Foundary
                </p>
                <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-slate-400 mt-1.5">
                  Organization login
                </p>
              </div>
            </div>

            <h2 className="text-[34px] sm:text-[40px] font-black text-slate-900 tracking-tight leading-[1.05]">
              Welcome back
            </h2>
            <p className="text-[15px] font-medium text-slate-500 mt-2.5">
              Continue to your Foundary workspace
            </p>
            <div className="mt-5 h-[3px] w-14 rounded-full bg-[#1b365d]" />
          </div>

          {error ? (
            <div className="flex items-center gap-2 bg-rose-50 border border-rose-100 text-rose-700 px-3.5 py-3 rounded-xl text-xs font-bold mb-5">
              <AlertCircle size={16} className="shrink-0" />
              <span>{error}</span>
            </div>
          ) : null}

          <form onSubmit={onSubmit} className="space-y-4">
            <div>
              <label className="text-[11px] font-bold text-slate-500 mb-1.5 block">Email</label>
              <div className="relative group">
                <Mail
                  size={16}
                  className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 group-focus-within:text-[#1b365d] transition-colors"
                />
                <input
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full pl-10 pr-3 py-3 bg-white border border-slate-200 focus:border-[#1b365d] focus:ring-2 focus:ring-[#1b365d]/15 text-slate-800 font-semibold rounded-xl outline-none transition-all text-sm placeholder:text-slate-400"
                  placeholder="admin@company.com"
                />
              </div>
            </div>

            <div>
              <label className="text-[11px] font-bold text-slate-500 mb-1.5 block">Password</label>
              <div className="relative group">
                <Lock
                  size={16}
                  className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 group-focus-within:text-[#1b365d] transition-colors"
                />
                <input
                  type={showPassword ? "text" : "password"}
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full pl-10 pr-11 py-3 bg-white border border-slate-200 focus:border-[#1b365d] focus:ring-2 focus:ring-[#1b365d]/15 text-slate-800 font-semibold rounded-xl outline-none transition-all text-sm placeholder:text-slate-400"
                  placeholder="••••••••"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-[#1b365d]"
                  aria-label={showPassword ? "Hide password" : "Show password"}
                >
                  {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting || loading}
              className="w-full mt-1 bg-[#1b365d] hover:bg-[#152c4f] disabled:opacity-50 text-white font-bold py-3 rounded-xl text-sm transition-all shadow-[0_8px_20px_rgba(27,54,93,0.2)] hover:shadow-[0_10px_24px_rgba(27,54,93,0.28)] flex items-center justify-center gap-2"
            >
              {submitting ? (
                <>
                  <Loader2 size={16} className="animate-spin" />
                  Signing in…
                </>
              ) : (
                "Sign in"
              )}
            </button>
          </form>

          <div className="mt-8 flex flex-wrap items-center justify-center gap-x-4 gap-y-2 text-[12px]">
            <span className="font-semibold text-slate-400">Need help?</span>
            <a
              href="tel:+919876543210"
              className="inline-flex items-center gap-1.5 font-bold text-[#1b365d] hover:underline"
            >
              <Phone size={13} />
              +91 98765 43210
            </a>
            <span className="hidden sm:inline text-slate-300">·</span>
            <a
              href="mailto:support@msgtechnologies.com"
              className="inline-flex items-center gap-1.5 font-bold text-[#1b365d] hover:underline"
            >
              <Mail size={13} />
              support@msgtechnologies.com
            </a>
          </div>

          <p className="mt-6 text-center text-[11px] font-semibold text-slate-400 leading-relaxed">
            By signing in you agree to our{" "}
            <Link to="/privacy" className="font-bold text-[#1b365d] hover:underline">
              Privacy Policy
            </Link>{" "}
            and{" "}
            <Link to="/terms" className="font-bold text-[#1b365d] hover:underline">
              Terms of Use
            </Link>
            .
          </p>
        </div>
      </main>
    </div>
  );
}
