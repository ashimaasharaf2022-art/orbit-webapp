import { redirect } from "next/navigation";

// Legacy standalone HR preview page retired. HR features are available
// inside the authenticated Orbit workspace, where the real session role,
// active company and database-backed APIs are used.
export default function LegacyHrPageRedirect() {
  redirect("/");
}
