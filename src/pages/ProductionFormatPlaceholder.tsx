import { Navigate, useNavigate } from "react-router-dom";
import { ArrowLeft, ClipboardList, Loader2 } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import AppLayout from "../layout/AppLayout";
import PortalPageHeader, { PORTAL_PAGE_CLASS } from "../components/PortalPageHeader";

type Props = {
  title: string;
  subtitle?: string;
  refNo: string;
};

/** Temporary shell until the paper form is digitized. */
export default function ProductionFormatPlaceholder({ title, subtitle = "Production", refNo }: Props) {
  const { user, loading: authLoading, logout } = useAuth();
  const navigate = useNavigate();

  if (authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-200 font-jakarta">
        <Loader2 className="w-6 h-6 text-[#1b365d] animate-spin" />
      </div>
    );
  }

  if (!user) return <Navigate to="/login" replace />;

  return (
    <AppLayout
      user={user}
      activeCategoryId="production"
      onSelectCategory={(id) => {
        navigate("/");
        sessionStorage.setItem("foundary_active_category", id);
      }}
      onLogout={() => void logout()}
    >
      <div className={PORTAL_PAGE_CLASS}>
        <PortalPageHeader
          icon={ClipboardList}
          title={title}
          subtitle={subtitle}
          countLabel={refNo}
          actions={
            <button
              type="button"
              onClick={() => navigate("/")}
              className="inline-flex items-center gap-1.5 text-xs font-bold rounded-xl px-3.5 py-2 cursor-pointer bg-white text-[#1b365d] border border-[#1b365d]/20 hover:bg-[#1b365d] hover:text-white transition-all"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Back
            </button>
          }
        />

        <div className="bg-white border border-slate-200/90 rounded-2xl shadow-[0_4px_16px_rgba(15,23,42,0.07)] overflow-hidden">
          <div className="px-4 py-3 bg-gradient-to-r from-[#0f2240] to-[#1b365d] text-white">
            <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-sky-200/80 mb-1">
              {user.organizationName || "Foundary"} · Foundry Division
            </p>
            <h2 className="text-sm sm:text-base font-extrabold tracking-wide uppercase">{title}</h2>
            <p className="mt-1 text-[10px] font-bold uppercase tracking-wider text-sky-200/80">
              Ref. {refNo}
            </p>
          </div>
          <div className="px-6 py-14 text-center">
            <p className="text-sm font-bold text-slate-700">Format registered in Production</p>
            <p className="mt-2 text-xs font-semibold text-slate-400 max-w-md mx-auto leading-relaxed">
              Data entry for this sheet is not built yet. Share the paper form (columns / header
              fields) and it will be wired the same way as the other Production formats.
            </p>
          </div>
        </div>
      </div>
    </AppLayout>
  );
}
