import { useEffect, useState, type FormEvent } from "react";
import {
  CheckCircle2,
  Copy,
  Factory,
  FlaskConical,
  KeyRound,
  Loader2,
  Mail,
  Lock,
  Plus,
  ShieldCheck,
  Trash2,
  User,
  UserPlus,
  Users,
  Wrench,
  X,
} from "lucide-react";
import { Navigate, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import AppLayout from "../layout/AppLayout";
import PortalPageHeader, { PORTAL_PAGE_CLASS } from "../components/PortalPageHeader";
import PortalStatusBanner, { PortalLoadingPanel } from "../components/PortalStatusBanner";
import {
  addTeamMember,
  deleteTeamMember,
  listTeamMembers,
  resetTeamMemberPassword,
  teamRoleLabel,
  type TeamMember,
  type TeamRole,
} from "../api/team";

type CreatedCredentials = {
  username: string;
  email: string;
  password: string;
  role: string;
};

const emptyForm = {
  username: "",
  email: "",
  password: "",
  role: "" as "" | TeamRole,
};

export default function TeamPage() {
  const { user, loading: authLoading, logout } = useAuth();
  const navigate = useNavigate();
  const [operators, setOperators] = useState<TeamMember[]>([]);
  const [maxOperators, setMaxOperators] = useState(0);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [form, setForm] = useState(emptyForm);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [resetTarget, setResetTarget] = useState<TeamMember | null>(null);
  const [resetPassword, setResetPassword] = useState("");
  const [resetting, setResetting] = useState(false);
  const [createdCredentials, setCreatedCredentials] = useState<CreatedCredentials | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<TeamMember | null>(null);
  const [deleting, setDeleting] = useState(false);

  const fetchOperators = async () => {
    setLoading(true);
    setError("");
    try {
      const data = await listTeamMembers();
      setOperators(data.operators || []);
      setMaxOperators(data.maxOperators || 0);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load team members.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (user?.role === "admin") {
      void fetchOperators();
    } else {
      setLoading(false);
    }
  }, [user?.role, user?.id]);

  const copyText = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setMessage("Copied to clipboard.");
      setTimeout(() => setMessage(""), 2000);
    } catch {
      setError("Could not copy.");
    }
  };

  const openAddModal = () => {
    setCreatedCredentials(null);
    setError("");
    setMessage("");
    setForm(emptyForm);
    setIsModalOpen(true);
  };

  const handleAdd = async (e: FormEvent) => {
    e.preventDefault();
    if (!form.role) {
      setError("Please select a role.");
      return;
    }
    setSaving(true);
    setMessage("");
    setError("");
    try {
      const data = await addTeamMember(form as {
        username: string;
        email: string;
        password: string;
        role: TeamRole;
      });
      const roleLabel = teamRoleLabel(data.operator?.role || form.role);
      setCreatedCredentials({
        username: data.operator?.username || form.username,
        email: data.operator?.email || form.email,
        password: form.password,
        role: roleLabel,
      });
      setMessage(`${roleLabel} member added successfully.`);
      setForm(emptyForm);
      await fetchOperators();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to add member.");
    } finally {
      setSaving(false);
    }
  };

  const handleResetPassword = async (e: FormEvent) => {
    e.preventDefault();
    if (!resetTarget) return;
    setResetting(true);
    setMessage("");
    setError("");
    try {
      await resetTeamMemberPassword(resetTarget.id, resetPassword);
      setMessage(`Password updated for ${resetTarget.username}.`);
      setResetTarget(null);
      setResetPassword("");
      await fetchOperators();
      setTimeout(() => setMessage(""), 3000);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to reset password.");
    } finally {
      setResetting(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    setMessage("");
    setError("");
    try {
      const data = await deleteTeamMember(deleteTarget.id);
      setMessage(data.message || `${deleteTarget.username}'s login has been removed.`);
      setDeleteTarget(null);
      await fetchOperators();
      setTimeout(() => setMessage(""), 4000);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete team member.");
    } finally {
      setDeleting(false);
    }
  };

  if (authLoading) {
    return <PortalLoadingPanel message="Loading team access…" />;
  }
  if (!user) return <Navigate to="/login" replace />;

  const productionCount = operators.filter(
    (op) => op.role === "production" || op.role === "operator"
  ).length;
  const qualityCount = operators.filter((op) => op.role === "quality").length;
  const labCount = operators.filter((op) => op.role === "lab").length;
  const maintenanceCount = operators.filter((op) => op.role === "maintenance").length;
  const seatsFull = maxOperators > 0 && operators.length >= maxOperators;

  return (
    <AppLayout
      user={user}
      activeCategoryId="team"
      onSelectCategory={(id) => {
        navigate("/");
        sessionStorage.setItem("foundary_active_category", id);
      }}
      onLogout={() => void logout()}
    >
      <div className={PORTAL_PAGE_CLASS}>
        <PortalPageHeader
          icon={Users}
          title="Team"
          subtitle="Create Production, Quality, Lab, and Maintenance logins"
          countLabel={`${operators.length}/${maxOperators || 0} seats`}
          actions={
            <button
              type="button"
              onClick={openAddModal}
              disabled={seatsFull || user.role !== "admin"}
              className="inline-flex items-center gap-2 bg-[#1b365d] hover:bg-[#152c4f] disabled:opacity-50 text-white px-4 py-2 rounded-xl shadow-sm font-bold text-sm transition-colors"
            >
              <Plus size={16} strokeWidth={2.5} />
              Add Member
            </button>
          }
        />

        {user.role !== "admin" ? (
          <div className="bg-white border border-slate-200 rounded-2xl px-8 py-10 text-center shadow-sm max-w-md">
            <div className="w-12 h-12 mx-auto mb-3 rounded-xl bg-slate-100 flex items-center justify-center">
              <ShieldCheck className="w-6 h-6 text-slate-500" />
            </div>
            <p className="text-sm font-extrabold text-slate-800">Admin access only</p>
            <p className="text-xs font-semibold text-slate-500 mt-1.5">
              Only organization admins can manage team members.
            </p>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-4">
              <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm">
                <p className="text-[11px] font-extrabold uppercase tracking-wide text-slate-400">Organization</p>
                <p className="text-sm font-black text-slate-900 mt-2">{user.organizationName || "Foundary"}</p>
              </div>
              <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm">
                <p className="text-[11px] font-extrabold uppercase tracking-wide text-slate-400">Seats</p>
                <p className="text-sm font-black text-slate-900 mt-2">
                  {operators.length}/{maxOperators || 0}
                </p>
              </div>
              <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm">
                <p className="text-[11px] font-extrabold uppercase tracking-wide text-slate-400">Production</p>
                <p className="text-sm font-black text-slate-900 mt-2">{productionCount}</p>
              </div>
              <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm">
                <p className="text-[11px] font-extrabold uppercase tracking-wide text-slate-400">Quality</p>
                <p className="text-sm font-black text-slate-900 mt-2">{qualityCount}</p>
              </div>
              <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm">
                <p className="text-[11px] font-extrabold uppercase tracking-wide text-slate-400">Lab</p>
                <p className="text-sm font-black text-slate-900 mt-2">{labCount}</p>
              </div>
              <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm">
                <p className="text-[11px] font-extrabold uppercase tracking-wide text-slate-400">Maintenance</p>
                <p className="text-sm font-black text-slate-900 mt-2">{maintenanceCount}</p>
              </div>
            </div>

            <PortalStatusBanner
              message={error || message}
              variant={error ? "error" : "success"}
            />

            <div className="bg-white border border-slate-200/80 rounded-2xl shadow-[0_1px_3px_rgba(15,23,42,0.06)] overflow-hidden">
              {loading ? (
                <PortalLoadingPanel message="Loading team members…" />
              ) : operators.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-20 text-center px-4">
                  <div className="w-12 h-12 rounded-xl bg-slate-100 flex items-center justify-center mb-3">
                    <Users className="w-5 h-5 text-slate-400" />
                  </div>
                  <p className="text-sm font-extrabold text-slate-700 mb-3">No team members</p>
                  <button
                    type="button"
                    onClick={openAddModal}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#1b365d] text-white text-xs font-bold hover:bg-[#152c4f]"
                  >
                    <Plus size={14} />
                    Add Member
                  </button>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left min-w-[700px]">
                    <thead>
                      <tr className="border-b border-slate-100 text-[11px] font-extrabold uppercase tracking-wide text-slate-400">
                        <th className="px-5 py-3.5">Employee</th>
                        <th className="px-5 py-3.5">Role</th>
                        <th className="px-5 py-3.5">Email</th>
                        <th className="px-5 py-3.5">Login</th>
                        <th className="px-5 py-3.5 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-50">
                      {operators.map((op) => (
                        <tr key={op.id} className="hover:bg-slate-50/70 transition-colors">
                          <td className="px-5 py-4">
                            <div className="flex items-center gap-3">
                              <div className="w-9 h-9 rounded-xl bg-[#1b365d] text-white flex items-center justify-center font-extrabold text-sm shrink-0">
                                {op.username.charAt(0).toUpperCase()}
                              </div>
                              <span className="font-extrabold text-slate-900 text-sm">{op.username}</span>
                            </div>
                          </td>
                          <td className="px-5 py-4">
                            <span
                              className={`inline-flex text-[10px] font-extrabold px-2.5 py-1 rounded-lg ${
                                op.role === "quality"
                                  ? "bg-emerald-50 text-emerald-700"
                                  : op.role === "lab"
                                    ? "bg-sky-50 text-sky-700"
                                    : op.role === "maintenance"
                                      ? "bg-amber-50 text-amber-800"
                                      : "bg-[#1b365d]/10 text-[#1b365d]"
                              }`}
                            >
                              {teamRoleLabel(op.role)}
                            </span>
                          </td>
                          <td className="px-5 py-4 text-sm font-semibold text-slate-600">{op.email}</td>
                          <td className="px-5 py-4">
                            <span className="text-xs font-bold text-slate-500">Password hidden — use Reset</span>
                          </td>
                          <td className="px-5 py-4 text-right">
                            <div className="flex items-center justify-end gap-2">
                              <button
                                type="button"
                                onClick={() => {
                                  setResetTarget(op);
                                  setResetPassword("");
                                  setError("");
                                }}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-[#1b365d] bg-slate-50 hover:bg-[#1b365d]/10 border border-slate-200 rounded-lg transition-colors"
                              >
                                <KeyRound size={13} />
                                Reset
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setDeleteTarget(op);
                                  setError("");
                                }}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-rose-600 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-lg transition-colors"
                              >
                                <Trash2 size={13} />
                                Delete
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </>
        )}
      </div>

      {isModalOpen ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="absolute inset-0 bg-slate-900/30 backdrop-blur-sm"
            onClick={() => !saving && setIsModalOpen(false)}
          />
          <div className="relative w-full max-w-md bg-white rounded-2xl border border-slate-200 p-6 shadow-xl">
            <button
              type="button"
              onClick={() => setIsModalOpen(false)}
              className="absolute top-4 right-4 text-slate-400 hover:text-slate-700 bg-slate-100 p-2 rounded-xl transition-colors"
            >
              <X size={16} strokeWidth={2.5} />
            </button>

            <div className="flex items-center gap-3 mb-5">
              <div className="p-2 rounded-xl bg-[#1b365d]/10 text-[#1b365d]">
                <UserPlus size={18} strokeWidth={2.2} />
              </div>
              <h2 className="text-lg font-extrabold text-slate-900">Add Team Member</h2>
            </div>

            {createdCredentials ? (
              <div className="mb-5 p-4 bg-emerald-50 border border-emerald-200 rounded-xl">
                <p className="text-sm font-extrabold text-emerald-800 mb-2">Login details</p>
                <p className="text-xs font-semibold text-emerald-700">
                  Role: <span className="font-bold">{createdCredentials.role}</span>
                </p>
                <p className="text-xs font-semibold text-emerald-700 mt-1">
                  Email: <span className="font-bold">{createdCredentials.email}</span>
                </p>
                <p className="text-xs font-semibold text-emerald-700 mt-1">
                  Password: <span className="font-bold">{createdCredentials.password}</span>
                </p>
                <button
                  type="button"
                  onClick={() =>
                    void copyText(
                      `Email: ${createdCredentials.email}\nPassword: ${createdCredentials.password}`
                    )
                  }
                  className="mt-3 inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-emerald-800 bg-white rounded-lg border border-emerald-200"
                >
                  <Copy size={14} /> Copy
                </button>
              </div>
            ) : null}

            {error ? (
              <div className="mb-4 p-3 bg-rose-50 border border-rose-100 text-rose-700 text-xs font-bold rounded-xl">
                {error}
              </div>
            ) : null}

            <form onSubmit={handleAdd} className="space-y-3.5">
              <div>
                <label className="text-[11px] font-extrabold text-slate-500 uppercase tracking-wide mb-2 block">
                  Role <span className="text-rose-500">*</span>
                </label>
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => setForm({ ...form, role: "production" })}
                    className={`flex items-center gap-2 rounded-xl border px-3 py-2.5 transition-all ${
                      form.role === "production"
                        ? "bg-[#1b365d] border-[#1b365d] text-white shadow-sm"
                        : "bg-slate-50 border-slate-200 text-slate-700 hover:border-slate-300 hover:bg-white"
                    }`}
                  >
                    <span
                      className={`flex items-center justify-center w-8 h-8 rounded-lg shrink-0 ${
                        form.role === "production"
                          ? "bg-white/15 text-white"
                          : "bg-white border border-slate-200 text-[#1b365d]"
                      }`}
                    >
                      <Factory size={15} strokeWidth={2.2} />
                    </span>
                    <span className="text-sm font-extrabold">Production</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setForm({ ...form, role: "quality" })}
                    className={`flex items-center gap-2 rounded-xl border px-3 py-2.5 transition-all ${
                      form.role === "quality"
                        ? "bg-emerald-600 border-emerald-600 text-white shadow-sm"
                        : "bg-slate-50 border-slate-200 text-slate-700 hover:border-slate-300 hover:bg-white"
                    }`}
                  >
                    <span
                      className={`flex items-center justify-center w-8 h-8 rounded-lg shrink-0 ${
                        form.role === "quality"
                          ? "bg-white/15 text-white"
                          : "bg-white border border-slate-200 text-emerald-600"
                      }`}
                    >
                      <CheckCircle2 size={15} strokeWidth={2.2} />
                    </span>
                    <span className="text-sm font-extrabold">Quality</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setForm({ ...form, role: "lab" })}
                    className={`flex items-center gap-2 rounded-xl border px-3 py-2.5 transition-all ${
                      form.role === "lab"
                        ? "bg-sky-600 border-sky-600 text-white shadow-sm"
                        : "bg-slate-50 border-slate-200 text-slate-700 hover:border-slate-300 hover:bg-white"
                    }`}
                  >
                    <span
                      className={`flex items-center justify-center w-8 h-8 rounded-lg shrink-0 ${
                        form.role === "lab"
                          ? "bg-white/15 text-white"
                          : "bg-white border border-slate-200 text-sky-600"
                      }`}
                    >
                      <FlaskConical size={15} strokeWidth={2.2} />
                    </span>
                    <span className="text-sm font-extrabold">Lab</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setForm({ ...form, role: "maintenance" })}
                    className={`flex items-center gap-2 rounded-xl border px-3 py-2.5 transition-all ${
                      form.role === "maintenance"
                        ? "bg-amber-600 border-amber-600 text-white shadow-sm"
                        : "bg-slate-50 border-slate-200 text-slate-700 hover:border-slate-300 hover:bg-white"
                    }`}
                  >
                    <span
                      className={`flex items-center justify-center w-8 h-8 rounded-lg shrink-0 ${
                        form.role === "maintenance"
                          ? "bg-white/15 text-white"
                          : "bg-white border border-slate-200 text-amber-700"
                      }`}
                    >
                      <Wrench size={15} strokeWidth={2.2} />
                    </span>
                    <span className="text-sm font-extrabold">Maintenance</span>
                  </button>
                </div>
              </div>

              <div>
                <label className="text-[11px] font-extrabold text-slate-500 uppercase tracking-wide mb-1.5 block">
                  Employee name
                </label>
                <div className="relative">
                  <User className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                  <input
                    required
                    value={form.username}
                    onChange={(e) => setForm({ ...form, username: e.target.value })}
                    className="w-full pl-10 pr-3 py-2.5 bg-slate-50 border border-slate-200 focus:border-[#1b365d] focus:ring-2 focus:ring-[#1b365d]/15 text-slate-800 font-bold rounded-xl outline-none transition-all text-sm placeholder:text-slate-400"
                    placeholder="Employee name"
                  />
                </div>
              </div>

              <div>
                <label className="text-[11px] font-extrabold text-slate-500 uppercase tracking-wide mb-1.5 block">
                  Email
                </label>
                <div className="relative">
                  <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                  <input
                    type="email"
                    required
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                    className="w-full pl-10 pr-3 py-2.5 bg-slate-50 border border-slate-200 focus:border-[#1b365d] focus:ring-2 focus:ring-[#1b365d]/15 text-slate-800 font-bold rounded-xl outline-none transition-all text-sm placeholder:text-slate-400"
                    placeholder="member@company.com"
                  />
                </div>
              </div>

              <div>
                <label className="text-[11px] font-extrabold text-slate-500 uppercase tracking-wide mb-1.5 block">
                  Password
                </label>
                <div className="relative">
                  <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                  <input
                    type="password"
                    required
                    minLength={8}
                    value={form.password}
                    onChange={(e) => setForm({ ...form, password: e.target.value })}
                    className="w-full pl-10 pr-3 py-2.5 bg-slate-50 border border-slate-200 focus:border-[#1b365d] focus:ring-2 focus:ring-[#1b365d]/15 text-slate-800 font-bold rounded-xl outline-none transition-all text-sm placeholder:text-slate-400"
                    placeholder="Min. 8 characters"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={saving}
                className="w-full bg-[#1b365d] hover:bg-[#152c4f] text-white font-extrabold py-2.5 rounded-xl text-sm disabled:opacity-60 flex items-center justify-center gap-2 transition-all mt-2"
              >
                {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <UserPlus className="w-4 h-4" strokeWidth={2.5} />}
                Add Team Member
              </button>

              {createdCredentials ? (
                <button
                  type="button"
                  onClick={() => {
                    setIsModalOpen(false);
                    setCreatedCredentials(null);
                    setMessage("");
                  }}
                  className="w-full bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold py-2.5 rounded-xl text-sm"
                >
                  Done
                </button>
              ) : null}
            </form>
          </div>
        </div>
      ) : null}

      {resetTarget ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="absolute inset-0 bg-slate-900/30 backdrop-blur-sm"
            onClick={() => !resetting && setResetTarget(null)}
          />
          <div className="relative w-full max-w-md bg-white rounded-2xl border border-slate-200 p-6 shadow-xl">
            <button
              type="button"
              onClick={() => setResetTarget(null)}
              className="absolute top-4 right-4 text-slate-400 hover:text-slate-700 bg-slate-100 p-2 rounded-xl"
            >
              <X size={16} strokeWidth={2.5} />
            </button>
            <div className="flex items-center gap-3 mb-5">
              <div className="p-2 rounded-xl bg-[#1b365d]/10 text-[#1b365d]">
                <KeyRound size={18} strokeWidth={2.2} />
              </div>
              <div>
                <h2 className="text-lg font-extrabold text-slate-900">Reset Password</h2>
                <p className="text-xs font-semibold text-slate-500 mt-0.5">{resetTarget.username}</p>
              </div>
            </div>
            {error ? (
              <div className="mb-4 p-3 bg-rose-50 border border-rose-100 text-rose-700 text-xs font-bold rounded-xl">
                {error}
              </div>
            ) : null}
            <form onSubmit={handleResetPassword} className="space-y-3.5">
              <div>
                <label className="text-[11px] font-extrabold text-slate-500 uppercase tracking-wide mb-1.5 block">
                  New password
                </label>
                <div className="relative">
                  <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                  <input
                    type="text"
                    required
                    minLength={8}
                    value={resetPassword}
                    onChange={(e) => setResetPassword(e.target.value)}
                    className="w-full pl-10 pr-3 py-2.5 bg-slate-50 border border-slate-200 focus:border-[#1b365d] focus:ring-2 focus:ring-[#1b365d]/15 text-slate-800 font-bold rounded-xl outline-none text-sm"
                    placeholder="Min. 8 characters"
                  />
                </div>
              </div>
              <button
                type="submit"
                disabled={resetting}
                className="w-full bg-[#1b365d] hover:bg-[#152c4f] text-white font-extrabold py-2.5 rounded-xl text-sm disabled:opacity-60 flex items-center justify-center gap-2"
              >
                {resetting ? <Loader2 className="w-4 h-4 animate-spin" /> : <KeyRound className="w-4 h-4" />}
                Update password
              </button>
            </form>
          </div>
        </div>
      ) : null}

      {deleteTarget ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="absolute inset-0 bg-slate-900/30 backdrop-blur-sm"
            onClick={() => !deleting && setDeleteTarget(null)}
          />
          <div className="relative w-full max-w-sm bg-white rounded-2xl border border-slate-200 p-6 shadow-xl">
            <button
              type="button"
              onClick={() => setDeleteTarget(null)}
              className="absolute top-4 right-4 text-slate-400 hover:text-slate-700 bg-slate-100 p-2 rounded-xl"
            >
              <X size={16} strokeWidth={2.5} />
            </button>
            <div className="flex items-center gap-3 mb-4">
              <div className="p-2 rounded-xl bg-rose-50 text-rose-600">
                <Trash2 size={18} strokeWidth={2.2} />
              </div>
              <div>
                <h2 className="text-lg font-extrabold text-slate-900">Delete Team Member</h2>
                <p className="text-xs font-semibold text-slate-500 mt-0.5">{deleteTarget.username}</p>
              </div>
            </div>
            <div className="mb-5 p-3 bg-amber-50 border border-amber-200 rounded-xl">
              <p className="text-xs font-bold text-amber-800">
                This will remove <span className="font-extrabold">{deleteTarget.username}</span>'s login access only.
                Their saved data (reports, entries) will be preserved.
              </p>
            </div>
            {error ? (
              <div className="mb-4 p-3 bg-rose-50 border border-rose-100 text-rose-700 text-xs font-bold rounded-xl">
                {error}
              </div>
            ) : null}
            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                disabled={deleting}
                className="flex-1 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold py-2.5 rounded-xl text-sm transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void handleDelete()}
                disabled={deleting}
                className="flex-1 bg-rose-600 hover:bg-rose-700 text-white font-extrabold py-2.5 rounded-xl text-sm disabled:opacity-60 flex items-center justify-center gap-2 transition-colors"
              >
                {deleting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />}
                Delete Login
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </AppLayout>
  );
}
