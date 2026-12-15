import { createFileRoute } from "@tanstack/react-router";
import { TermsPage } from "@/features/family/legal-pages";

export const Route = createFileRoute("/terms")({
  staticData: { sitemap: true },
  head: () => ({
    meta: [
      { title: "Terms of Service | Chorepot" },
      {
        name: "description",
        content:
          "Chorepot terms of service, 14-day free trial, UK subscription pricing, and cancellation policy.",
      },
      { property: "og:title", content: "Terms of Service | Chorepot" },
      { property: "og:type", content: "website" },
    ],
  }),
  component: TermsPage,
});
