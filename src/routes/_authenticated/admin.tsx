import { createFileRoute, redirect } from "@tanstack/react-router";
import { AdminDashboard } from "@/features/family/admin-dashboard";
import { checkFounderAdminAccess } from "@/features/family/admin.functions";

export const Route = createFileRoute("/_authenticated/admin")({
  staticData: { sitemap: false },
  ssr: false,
  beforeLoad: async () => {
    const res = await checkFounderAdminAccess();
    if (!res.isAdmin) {
      throw redirect({ to: "/dashboard", replace: true });
    }
  },
  head: () => ({
    meta: [
      { title: "Founder Analytics | Chorepot" },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  component: AdminDashboard,
});
