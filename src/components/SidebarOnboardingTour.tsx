import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";
import { useLocation, useNavigate } from "react-router-dom";
import { X } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import type { FoundaryUser } from "../api/auth";
import { isOrgAdmin, sidebarGroupsForUser } from "../utils/access";

const TOUR_VERSION = "v1";
const CATEGORY_STORAGE_KEY = "foundary_active_category";

function storageKey(userId: number | string | undefined) {
  return `foundary_sidebar_tour_${TOUR_VERSION}_${userId || "anon"}`;
}

function stepKey(userId: number | string | undefined) {
  return `foundary_sidebar_tour_step_${TOUR_VERSION}_${userId || "anon"}`;
}

function activeKey(userId: number | string | undefined) {
  return `foundary_sidebar_tour_running_${TOUR_VERSION}_${userId || "anon"}`;
}

const CATEGORY_BLURBS: Record<string, string> = {
  dashboard:
    "Your foundry overview — heats, casting weight, plan attainment, and quality at a glance.",
  team: "Create Production, Quality, and Lab logins. Reset passwords or remove access anytime.",
  "marketing-development":
    "Marketing & development formats — enquiries, product realisation, APQP, and tooling.",
  "management-representative":
    "MR documents — CAPA, continual improvement, issue control, and meeting records.",
  "iqa-qa": "Internal quality audit plans, schedules, observation sheets, and NC reports.",
  "hr-training": "Training need identification, plans, records, skill matrix, and team access.",
  "quality-control":
    "QC formats — inspection, hardness, calibration, rejection, and audit reports.",
  production:
    "Shop-floor production — heat report, moulding, sand testing, pattern, and scrap notes.",
  "part-master": "Part master — patterns and core boxes (paginated list).",
  "master-list": "Master lists — formats, gauges, drawings, equipment, and document issue.",
  inventory: "Inward register, part store, and dispatch for foundry stock.",
  purchase: "Purchase and supplier assessment / monitoring formats (admin).",
  store: "Daily stock, material issue, min-max levels, shelf life, and quarantine.",
  maintenance: "Preventive maintenance schedules, breakdowns, and machine history.",
  registers: "Material and vendor stock registers for store control.",
};

type TourStep = {
  id: string;
  title: string;
  body: string;
  categoryId?: string;
  requireHome?: boolean;
  goTeam?: boolean;
};

function buildSteps(user: FoundaryUser | null): TourStep[] {
  const firstName = String(user?.username || "")
    .trim()
    .split(/\s+/)[0];
  const orgName = String(user?.organizationName || "").trim();
  const hello = firstName ? `Welcome, ${firstName}` : "Welcome aboard";
  const orgBit = orgName
    ? ` You’re set up for ${orgName} —`
    : " You’re in the right place —";

  const steps: TourStep[] = [
    {
      id: "sidebar-brand",
      title: hello,
      body: `We’re glad you’re here.${orgBit} Foundary QMS keeps quality and production formats clear and connected. This short walk shows the left menu and Dashboard.`,
    },
  ];

  steps.push({
    id: "group-Overview",
    title: "Overview",
    body: "Start here for Dashboard Overview and Team Management.",
  });

  steps.push({
    id: "nav-dashboard",
    title: "Dashboard Overview",
    body: CATEGORY_BLURBS.dashboard,
    categoryId: "dashboard",
    requireHome: true,
  });

  if (isOrgAdmin(user?.role)) {
    steps.push({
      id: "nav-team",
      title: "Team Management",
      body: CATEGORY_BLURBS.team,
      goTeam: true,
    });
  }

  const groups = sidebarGroupsForUser(user);
  for (const group of groups) {
    steps.push({
      id: `group-${group.label}`,
      title: group.label,
      body: `Items under “${group.label}”. Use Next to walk through each one.`,
    });

    for (const category of group.categories) {
      steps.push({
        id: `nav-${category.id}`,
        title: category.name,
        body:
          CATEGORY_BLURBS[category.id] ||
          `Open ${category.name} from the sidebar to see its format cards.`,
        categoryId: category.id,
        requireHome: true,
      });
    }
  }

  steps.push({
    id: "sidebar-account",
    title: "Your account",
    body: "Your name and role are here. Sign Out ends your session. Next: Dashboard walkthrough.",
    requireHome: true,
    categoryId: "dashboard",
  });

  steps.push(
    {
      id: "dash-header",
      title: "Dashboard home",
      body: "Plant overview for your organization. Search heats by part, Sync fresh data, and see today’s date.",
      requireHome: true,
      categoryId: "dashboard",
    },
    {
      id: "dash-period",
      title: "Period filter",
      body: "Filter dashboard numbers by Today, 1 Week, 2 Weeks, 1 Month, or All Time.",
      requireHome: true,
      categoryId: "dashboard",
    },
    {
      id: "dash-kpis",
      title: "At a glance KPIs",
      body: "Quick totals for heats, good casting, plan attainment, rejection, abnormal situations, and scrap.",
      requireHome: true,
      categoryId: "dashboard",
    },
    {
      id: "dash-panels",
      title: "Shop floor panels",
      body: "Charts and tables for production plan vs actual, rejection quality, and recent heat logs.",
      requireHome: true,
      categoryId: "dashboard",
    }
  );

  return steps;
}

function getHighlightRect(el: Element | null) {
  if (!el) return null;
  const r = el.getBoundingClientRect();
  const pad = 6;
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const top = Math.max(8, r.top - pad);
  const left = Math.max(8, r.left - pad);
  const width = Math.min(r.width + pad * 2, vw - left - 8);
  const height = Math.min(r.height + pad * 2, vh - top - 8);
  if (width < 20 || height < 20) return null;
  return { top, left, width, height };
}

type Props = {
  onSelectCategory: (id: string) => void;
};

export default function SidebarOnboardingTour({ onSelectCategory }: Props) {
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [active, setActive] = useState(false);
  const [stepIndex, setStepIndex] = useState(0);
  const [rect, setRect] = useState<{ top: number; left: number; width: number; height: number } | null>(
    null
  );

  const steps = useMemo(() => buildSteps(user), [user]);

  useEffect(() => {
    if (loading || !user?.id) return;
    try {
      if (localStorage.getItem(storageKey(user.id)) === "1") return;
      const running = sessionStorage.getItem(activeKey(user.id)) === "1";
      const savedStep = parseInt(sessionStorage.getItem(stepKey(user.id)) || "0", 10);
      if (running) {
        setStepIndex(Number.isFinite(savedStep) ? savedStep : 0);
        setActive(true);
        return;
      }
    } catch {
      /* ignore */
    }
    const t = window.setTimeout(() => {
      try {
        sessionStorage.setItem(activeKey(user.id), "1");
        sessionStorage.setItem(stepKey(user.id), "0");
      } catch {
        /* ignore */
      }
      setStepIndex(0);
      setActive(true);
    }, 450);
    return () => window.clearTimeout(t);
  }, [loading, user?.id]);

  const finish = useCallback(() => {
    try {
      if (user?.id) {
        localStorage.setItem(storageKey(user.id), "1");
        sessionStorage.removeItem(activeKey(user.id));
        sessionStorage.removeItem(stepKey(user.id));
      }
    } catch {
      /* ignore */
    }
    setActive(false);
  }, [user?.id]);

  const goNext = useCallback(() => {
    setStepIndex((i) => {
      if (i >= steps.length - 1) {
        finish();
        return i;
      }
      const next = i + 1;
      try {
        if (user?.id) sessionStorage.setItem(stepKey(user.id), String(next));
      } catch {
        /* ignore */
      }
      return next;
    });
  }, [steps.length, finish, user?.id]);

  const goBack = useCallback(() => {
    setStepIndex((i) => {
      const next = Math.max(0, i - 1);
      try {
        if (user?.id) sessionStorage.setItem(stepKey(user.id), String(next));
      } catch {
        /* ignore */
      }
      return next;
    });
  }, [user?.id]);

  useEffect(() => {
    if (!active) return;
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName || "";
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || (e.target as HTMLElement)?.isContentEditable) {
        return;
      }
      if (e.key === "ArrowRight" || e.key === "ArrowDown") {
        e.preventDefault();
        goNext();
      } else if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
        e.preventDefault();
        goBack();
      } else if (e.key === "Escape") {
        e.preventDefault();
        finish();
      } else if (e.key === "Enter") {
        e.preventDefault();
        goNext();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [active, goNext, goBack, finish]);

  const step = steps[stepIndex] || null;

  useEffect(() => {
    if (!active || !step) return;

    if (step.goTeam) {
      if (location.pathname !== "/hr/team") {
        navigate("/hr/team");
      }
      return;
    }

    if (step.requireHome || step.categoryId) {
      const nextCat = step.categoryId || "dashboard";
      try {
        sessionStorage.setItem(CATEGORY_STORAGE_KEY, nextCat);
      } catch {
        /* ignore */
      }
      if (location.pathname !== "/") {
        navigate("/", { replace: true });
      } else {
        onSelectCategory(nextCat);
      }
    }
  }, [active, step?.id, step?.goTeam, step?.requireHome, step?.categoryId, location.pathname, navigate, onSelectCategory]);

  const refreshRect = useCallback(() => {
    if (!step) {
      setRect(null);
      return;
    }
    const el = document.querySelector(`[data-tour-id="${step.id}"]`);
    if (el) {
      el.scrollIntoView({ block: "center", inline: "nearest", behavior: "smooth" });
      setRect(getHighlightRect(el));
    } else {
      setRect(null);
    }
  }, [step]);

  useLayoutEffect(() => {
    if (!active) return;
    refreshRect();
    const onResize = () => refreshRect();
    window.addEventListener("resize", onResize);
    const id = window.setInterval(refreshRect, 400);
    return () => {
      window.removeEventListener("resize", onResize);
      window.clearInterval(id);
    };
  }, [active, stepIndex, refreshRect, location.pathname]);

  const tooltipRef = useRef<HTMLDivElement | null>(null);
  const [tipPos, setTipPos] = useState({ top: 80, left: 16 });

  useLayoutEffect(() => {
    if (!active) return;

    const place = () => {
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const margin = 12;
      const tipEl = tooltipRef.current;
      const tipW = tipEl?.offsetWidth || Math.min(320, vw - 24);
      const tipH = tipEl?.offsetHeight || 180;

      let top: number;
      let left: number;

      if (!rect) {
        top = Math.max(margin, (vh - tipH) / 2);
        left = Math.max(margin, (vw - tipW) / 2);
      } else {
        const spaceRight = vw - (rect.left + rect.width) - margin;
        const spaceBelow = vh - (rect.top + rect.height) - margin;
        const spaceAbove = rect.top - margin;

        if (spaceRight >= tipW + 8) {
          left = rect.left + rect.width + 14;
          top = rect.top;
        } else if (spaceBelow >= tipH + 8) {
          left = rect.left;
          top = rect.top + rect.height + 12;
        } else if (spaceAbove >= tipH + 8) {
          left = rect.left;
          top = rect.top - tipH - 12;
        } else {
          left = Math.min(vw - tipW - margin, Math.max(margin, Math.min(rect.left + rect.width + 14, vw * 0.35)));
          top = Math.min(vh - tipH - margin, Math.max(margin, rect.top));
        }

        left = Math.min(Math.max(margin, left), vw - tipW - margin);
        top = Math.min(Math.max(margin, top), vh - tipH - margin);
      }

      setTipPos({ top, left });
    };

    place();
    const id = window.requestAnimationFrame(place);
    window.addEventListener("resize", place);
    return () => {
      window.cancelAnimationFrame(id);
      window.removeEventListener("resize", place);
    };
  }, [active, rect, stepIndex, step?.id]);

  if (!active || !step) return null;

  const isLast = stepIndex >= steps.length - 1;

  return createPortal(
    <div className="fixed inset-0 z-[200] font-jakarta" role="dialog" aria-modal="true" aria-label="Sidebar tour">
      {!rect && <div className="absolute inset-0 bg-slate-900/55" onClick={finish} />}

      {rect ? (
        <>
          <div className="absolute inset-0" onClick={finish} aria-hidden />
          <div
            className="pointer-events-none absolute z-[1] rounded-xl border-2 border-sky-300 bg-transparent shadow-[0_0_0_9999px_rgba(15,23,42,0.55)] transition-all duration-200"
            style={{
              top: rect.top,
              left: rect.left,
              width: Math.max(24, rect.width),
              height: Math.max(24, rect.height),
              maxWidth: "calc(100vw - 16px)",
              maxHeight: "calc(100vh - 16px)",
            }}
          />
        </>
      ) : null}

      <div
        ref={tooltipRef}
        className="absolute z-[2] w-[min(340px,calc(100vw-24px))] max-h-[min(420px,calc(100vh-24px))] overflow-y-auto rounded-2xl border border-slate-200 bg-white p-3 shadow-2xl sm:p-4"
        style={{ top: tipPos.top, left: tipPos.left }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-2 flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="text-[10px] font-extrabold uppercase tracking-wider text-[#1b365d]/70">
              Step {stepIndex + 1} of {steps.length}
            </p>
            <h3 className="mt-0.5 break-words text-sm font-extrabold text-slate-900 sm:text-base">
              {step.title}
            </h3>
          </div>
          <button
            type="button"
            onClick={finish}
            className="shrink-0 rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            aria-label="Close tour"
          >
            <X size={16} />
          </button>
        </div>
        <p className="mb-3 text-xs leading-relaxed text-slate-600 sm:mb-4 sm:text-sm">{step.body}</p>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={finish}
            className="px-2 py-1.5 text-xs font-bold text-slate-500 hover:text-slate-800"
          >
            Skip
          </button>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={stepIndex === 0}
              onClick={goBack}
              className="rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-40"
            >
              Back
            </button>
            <button
              type="button"
              onClick={goNext}
              className="rounded-xl bg-[#1b365d] px-3.5 py-1.5 text-xs font-bold text-white hover:bg-[#152a4a]"
            >
              {isLast ? "Done" : "Next"}
            </button>
          </div>
        </div>
        <p className="mt-2 text-center text-[10px] font-semibold text-slate-400">
          ← → arrows · Enter next · Esc skip
        </p>
      </div>
    </div>,
    document.body
  );
}
