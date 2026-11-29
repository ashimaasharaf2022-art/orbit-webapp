export type PageRole = "owner" | "admin" | "hr" | "employee";

/** Client-side navigation visibility only. API routes must enforce permissions independently. */
const ACCESS: Record<string, readonly PageRole[]> = {
  "my-leave": ["owner", "admin", "hr", "employee"],
  "leave": ["owner", "admin", "hr"],
  "hr-management": ["owner", "admin", "hr", "employee"],
};

export function canOpenPage(role: PageRole, pageKey: string): boolean {
  const allowed = ACCESS[pageKey];
  return allowed ? allowed.includes(role) : true;
}
