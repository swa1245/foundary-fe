import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import logo from "../assets/playstore_rounded.png";

type Props = {
  title: string;
  updated: string;
  children: ReactNode;
};

export default function LegalDoc({ title, updated, children }: Props) {
  const { user } = useAuth();
  const backTo = user ? "/" : "/login";
  const backLabel = user ? "Back to app" : "Back to sign in";

  return (
    <div className="font-jakarta min-h-screen bg-[#eef3f9] text-slate-800">
      <header className="border-b border-slate-200/80 bg-white">
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-4 px-5 py-4">
          <Link to={backTo} className="flex items-center gap-2.5">
            <img
              src={logo}
              alt="File Free Foundary"
              className="h-9 w-9 rounded-xl object-cover border border-[#1b365d]/20"
            />
            <div>
              <p className="text-sm font-black tracking-tight text-[#1b365d] leading-none">
                File Free Foundary
              </p>
              <p className="mt-1 text-[10px] font-bold uppercase tracking-[0.14em] text-slate-400">
                Legal
              </p>
            </div>
          </Link>
          <Link to={backTo} className="text-xs font-bold text-[#1b365d] hover:underline">
            {backLabel}
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-5 py-10 sm:py-14">
        <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#1b365d]">
          File Free Foundary
        </p>
        <h1 className="mt-2 text-3xl sm:text-4xl font-black tracking-tight text-slate-900">
          {title}
        </h1>
        <p className="mt-2 text-xs font-semibold text-slate-500">Last updated: {updated}</p>
        <div className="mt-8 space-y-5 text-sm font-medium leading-relaxed text-slate-600 [&_h2]:mt-8 [&_h2]:text-base [&_h2]:font-black [&_h2]:text-slate-900 [&_ul]:list-disc [&_ul]:space-y-1 [&_ul]:pl-5 [&_a]:font-bold [&_a]:text-[#1b365d] [&_a]:underline">
          {children}
        </div>
      </main>
    </div>
  );
}
