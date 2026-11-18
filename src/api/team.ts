import { apiFetch, parseJson } from "./client";

export type TeamRole = "production" | "quality" | "lab" | "maintenance";

export type TeamMember = {
  id: number;
  username: string;
  email: string;
  role: TeamRole | string;
  createdAt?: string;
};

export function teamRoleLabel(role: string | undefined): string {
  const r = String(role || "").toLowerCase();
  if (r === "quality") return "Quality";
  if (r === "lab") return "Lab";
  if (r === "maintenance") return "Maintenance";
  if (r === "production" || r === "operator") return "Production";
  return role || "Member";
}

export async function listTeamMembers(): Promise<{
  operators: TeamMember[];
  maxOperators: number;
}> {
  const res = await apiFetch("/api/auth/operators");
  return parseJson<{ operators: TeamMember[]; maxOperators: number }>(res);
}

export async function addTeamMember(payload: {
  username: string;
  email: string;
  password: string;
  role: TeamRole;
}): Promise<{ message: string; operator: TeamMember }> {
  const res = await apiFetch("/api/auth/operators", {
    method: "POST",
    body: JSON.stringify(payload),
  });
  return parseJson<{ message: string; operator: TeamMember }>(res);
}

export async function resetTeamMemberPassword(
  id: number,
  password: string
): Promise<{ message: string; operator: TeamMember }> {
  const res = await apiFetch(`/api/auth/operators/${id}/password`, {
    method: "PUT",
    body: JSON.stringify({ password }),
  });
  return parseJson<{ message: string; operator: TeamMember }>(res);
}

export async function deleteTeamMember(id: number): Promise<{ success: boolean; message: string }> {
  const res = await apiFetch(`/api/auth/operators/${id}`, { method: "DELETE" });
  return parseJson<{ success: boolean; message: string }>(res);
}
