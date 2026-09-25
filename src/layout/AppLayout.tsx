import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import {
  Briefcase,
  CheckCircle,
  ClipboardCheck,
  Factory,
  FolderOpen,
  GraduationCap,
  LayoutDashboard,
  LayoutGrid,
  LogOut,
  Package,
  ShoppingCart,
  User,
  UserCog,
  Database,
  Warehouse,
} from "lucide-react";
import { useLocation, useNavigate } from "react-router-dom";
import type { FoundaryUser } from "../api/auth";
import { isOrgAdmin, sidebarGroupsForUser } from "../utils/access";
import SidebarOnboardingTour from "../components/SidebarOnboardingTour";
import { useTableKeyboardNav } from "../hooks/useTableKeyboardNav";

const CATEGORY_ICONS: Record<string, LucideIcon> = {
  "marketing-development": FolderOpen,
  "management-representative": Briefcase,
  "iqa-qa": ClipboardCheck,
  "hr-training": GraduationCap,
  "quality-control": CheckCircle,
  production: Factory,
  "master-list": LayoutGrid,
  "part-master": Database,
  inventory: Warehouse,
  store: Package,
  purchase: ShoppingCart,
  maintenance: LayoutGrid,
  registers: Package,
};

type Props = {
  user: FoundaryUser;
  activeCategoryId: string;
  onSelectCategory: (id: string) => void;
  onLogout: () => void;
  children: ReactNode;
};

export default function AppLayout({
  user,
  activeCategoryId,
  onSelectCategory,
  onLogout,
  children,
}: Props) {
  useTableKeyboardNav();
  const navigate = useNavigate();
  const location = useLocation();
  const showTeamNav = isOrgAdmin(user.role);
  const teamActive = location.pathname === "/hr/team" || location.pathname.startsWith("/hr/team/");

  const roleLabel =
    user.role === "admin"
      ? "Admin"
      : user.role === "quality"
        ? "Quality"
        : user.role === "lab"
          ? "Lab"
          : user.role === "production" || user.role === "operator"
            ? "Production"
            : user.role || "User";

  const roleBadgeClass =
    user.role === "admin"
      ? "bg-[#1b365d]/10 text-[#1b365d] border-[#1b365d]/15"
      : user.role === "quality"
        ? "bg-emerald-50 text-emerald-700 border-emerald-100"
        : user.role === "lab"
          ? "bg-sky-50 text-sky-700 border-sky-100"
          : "bg-[#1b365d]/10 text-[#1b365d] border-[#1b365d]/15";

  const sidebarGroups = sidebarGroupsForUser(user);

  return (
    <div className="flex h-screen bg-gray-250 overflow-hidden">
      <aside className="foundry-side w-[272px] bg-white text-slate-800 h-screen flex flex-col border-r border-slate-200/80 relative z-30 shrink-0 font-jakarta">
        <div className="px-4 pt-4 pb-3 shrink-0" data-tour-id="sidebar-brand">
          <div className="flex items-center gap-3 px-2.5 py-2.5 rounded-2xl bg-white border border-slate-200/80 shadow-[0_1px_3px_rgba(15,23,42,0.04)]">
            <div className="p-2 bg-[#1b365d] text-white rounded-xl shadow-sm shrink-0">
              <Factory size={16} strokeWidth={2.2} />
            </div>
            <div className="min-w-0">
              <h1
                className="text-[13px] font-extrabold tracking-tight text-slate-900 truncate"
                title={user.organizationName || "Foundary"}
              >
                {user.organizationName || "Foundary"}
              </h1>
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mt-0.5">
                QMS · Quality Records
              </p>
            </div>
          </div>
        </div>

        <nav
          className="flex-1 overflow-y-auto px-3 pb-3 space-y-4 custom-scrollbar-soft"
          aria-label="Quality record categories"
        >
          <div data-tour-id="group-Overview">
            <p className="px-3 mb-1.5 text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
              Overview
            </p>
            <button
              type="button"
              data-tour-id="nav-dashboard"
              onClick={() => onSelectCategory("dashboard")}
              className={`group w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-[13px] font-bold transition-all duration-200 text-left ${
                activeCategoryId === "dashboard"
                  ? "bg-[#1b365d] text-white shadow-sm"
                  : "text-slate-600 hover:bg-slate-50 hover:text-slate-900 hover:shadow-sm"
              }`}
            >
              <span
                className={`flex items-center justify-center w-8 h-8 rounded-lg shrink-0 transition-colors ${
                  activeCategoryId === "dashboard"
                    ? "bg-white/15 text-white"
                    : "bg-slate-50 text-slate-500 border border-slate-200/80 group-hover:border-slate-300 group-hover:text-[#1b365d]"
                }`}
              >
                <LayoutDashboard size={16} strokeWidth={2.2} />
              </span>
              <span className="truncate leading-snug">Dashboard Overview</span>
            </button>

            {showTeamNav ? (
              <button
                type="button"
                data-tour-id="nav-team"
                onClick={() => navigate("/hr/team")}
                className={`group w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-[13px] font-bold transition-all duration-200 text-left mt-1 ${
                  teamActive
                    ? "bg-[#1b365d] text-white shadow-sm"
                    : "text-slate-600 hover:bg-slate-50 hover:text-slate-900 hover:shadow-sm"
                }`}
              >
                <span
                  className={`flex items-center justify-center w-8 h-8 rounded-lg shrink-0 transition-colors ${
                    teamActive
                      ? "bg-white/15 text-white"
                      : "bg-slate-50 text-slate-500 border border-slate-200/80 group-hover:border-slate-300 group-hover:text-[#1b365d]"
                  }`}
                >
                  <UserCog size={16} strokeWidth={teamActive ? 2.4 : 2.2} />
                </span>
                <span className="truncate leading-snug">Team Management</span>
              </button>
            ) : null}
          </div>

          <div>
            {sidebarGroups.map((group) => (
              <div key={group.label} className="mb-4 last:mb-0" data-tour-id={`group-${group.label}`}>
                <p className="px-3 mb-1.5 text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                  {group.label}
                </p>
                <div className="space-y-1">
                  {group.categories.map((category) => {
                    const active = !teamActive && category.id === activeCategoryId;
                    const Icon = CATEGORY_ICONS[category.id] || FolderOpen;
                    return (
                      <button
                        key={category.id}
                        type="button"
                        data-tour-id={`nav-${category.id}`}
                        title={category.name}
                        onClick={() => onSelectCategory(category.id)}
                        className={`group w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-[13px] font-bold transition-all duration-200 text-left ${
                          active
                            ? "bg-[#1b365d] text-white shadow-sm"
                            : "text-slate-600 hover:bg-slate-50 hover:text-slate-900 hover:shadow-sm"
                        }`}
                      >
                        <span
                          className={`flex items-center justify-center w-8 h-8 rounded-lg shrink-0 transition-colors ${
                            active
                              ? "bg-white/15 text-white"
                              : "bg-slate-50 text-slate-500 border border-slate-200/80 group-hover:border-slate-300 group-hover:text-[#1b365d]"
                          }`}
                        >
                          <Icon size={16} strokeWidth={active ? 2.4 : 2} />
                        </span>
                        <span className="truncate leading-snug">{category.name}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </nav>

        <div className="shrink-0 px-3 pb-3" data-tour-id="sidebar-account">
          <div className="rounded-xl bg-white border border-slate-200/80 shadow-[0_1px_3px_rgba(15,23,42,0.05)] p-2.5">
            <div className="flex items-center gap-2.5 mb-2">
              <div className="relative shrink-0">
                <div className="w-8 h-8 rounded-lg bg-[#1b365d] text-white flex items-center justify-center font-extrabold text-xs">
                  {user.username ? user.username.charAt(0).toUpperCase() : <User size={14} />}
                </div>
                <span
                  className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-emerald-500 border-2 border-white"
                  title="Signed in"
                />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-extrabold text-slate-900 truncate leading-tight">
                  {user.username || "User"}
                </p>
                <span
                  className={`inline-flex mt-1 text-[9px] font-extrabold tracking-wide px-1.5 py-0.5 rounded border ${roleBadgeClass}`}
                >
                  {roleLabel}
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={onLogout}
              className="w-full flex items-center justify-center gap-2 px-2.5 py-1.5 rounded-lg bg-rose-50/40 border border-rose-300 text-rose-700 hover:bg-rose-600 hover:border-rose-600 hover:text-white transition-all duration-200 group"
            >
              <LogOut size={13} strokeWidth={2.4} />
              <span className="text-xs font-bold">Sign Out</span>
            </button>
          </div>
        </div>
      </aside>

      <main className="foundry-main flex-1 min-w-0 overflow-auto bg-gray-250">{children}</main>
      <SidebarOnboardingTour onSelectCategory={onSelectCategory} />
    </div>
  );
}
