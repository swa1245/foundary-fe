import type { ReactNode } from "react";
import { Navigate } from "react-router-dom";
import { Loader2 } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { isOrgAdmin } from "../utils/access";

export default function AdminRoute({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-200 font-jakarta">
        <div className="flex items-center gap-3 bg-white border border-slate-200 rounded-2xl px-5 py-4 shadow-sm">
          <Loader2 className="w-5 h-5 text-[#1b365d] animate-spin" />
          <p className="text-sm font-bold text-slate-600">Loading session…</p>
        </div>
      </div>
    );
  }

  if (!user) return <Navigate to="/login" replace />;
  if (!isOrgAdmin(user.role)) return <Navigate to="/" replace />;
  return <>{children}</>;
}
