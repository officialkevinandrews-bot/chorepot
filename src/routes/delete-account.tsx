import { createFileRoute } from "@tanstack/react-router";
import { DeleteAccountPage } from "@/features/family/legal-pages";

export const Route = createFileRoute("/delete-account")({
  staticData: { sitemap: true },
  head: () => ({
    meta: [
      { title: "Delete Account & Data | Chorepot" },
      {
        name: "description",
        content:
          "Permanently delete your Chorepot account, child profiles, chores, ledger history, and uploaded photos.",
      },
      { property: "og:title", content: "Delete Account & Data | Chorepot" },
      { property: "og:type", content: "website" },
    ],
  }),
  component: DeleteAccountPage,
});
