import { createFileRoute } from "@tanstack/react-router";
import { PrivacyPolicyPage } from "@/features/family/legal-pages";

export const Route = createFileRoute("/privacy")({
  staticData: { sitemap: true },
  head: () => ({
    meta: [
      { title: "Privacy Policy | Chorepot" },
      {
        name: "description",
        content:
          "How Chorepot (Hyper Toad Development) protects your family's and children's privacy under UK GDPR.",
      },
      { property: "og:title", content: "Privacy Policy | Chorepot" },
      { property: "og:type", content: "website" },
    ],
  }),
  component: PrivacyPolicyPage,
});
