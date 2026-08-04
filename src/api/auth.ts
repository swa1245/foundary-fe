export type FoundaryUser = {
  id: number;
  username: string;
  email: string;
  role: string;
  organizationId: number;
  organizationName: string;
  organizationAddress?: string;
};

const STORAGE_KEY = "foundary_dummy_user";

const DEFAULT_USER: FoundaryUser = {
  id: 1,
  username: "admin_foundary",
  email: "admin@company.com",
  role: "ADMIN",
  organizationId: 1,
  organizationName: "MSG Foundary Industries",
  organizationAddress: "Industrial Area, Phase II, New Delhi",
};

export async function login(email: string, _password: string): Promise<FoundaryUser> {
  // Simulate network latency for smooth UI feedback
  await new Promise((resolve) => setTimeout(resolve, 400));

  const user: FoundaryUser = {
    ...DEFAULT_USER,
    email: email.trim() || DEFAULT_USER.email,
    username: email.split("@")[0] || DEFAULT_USER.username,
  };

  localStorage.setItem(STORAGE_KEY, JSON.stringify(user));
  return user;
}

export async function logout(): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, 200));
  localStorage.removeItem(STORAGE_KEY);
}

export async function fetchMe(): Promise<FoundaryUser | null> {
  await new Promise((resolve) => setTimeout(resolve, 150));
  const raw = localStorage.getItem(STORAGE_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as FoundaryUser;
  } catch {
    return null;
  }
}
