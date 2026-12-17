import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { LandingPage } from "@/features/family/landing-page";
import { isRunningInApk } from "@/features/family/model";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/")({
  staticData: { sitemap: true },
  head: () => ({
    meta: [
      { title: "Chorepot | Chores and pocket money for UK families" },
      {
        name: "description",
        content:
          "Children tick off chores cheered on by their own Buddy, parents approve with a tap, and pocket money adds up in pounds and pence.",
      },
      {
        property: "og:title",
        content: "Chorepot | Chores done without the nagging",
      },
      {
        property: "og:description",
        content:
          "Family chores, photo proof, savings goals and a Buddy that cheers children on. From £2 a month.",
      },
      { property: "og:type", content: "website" },
      { property: "og:image", content: "https://chorepot.co.uk/og-share.jpg" },
      { property: "og:image:width", content: "1200" },
      { property: "og:image:height", content: "630" },
      {
        property: "og:image:alt",
        content: "Chorepot — Chores done without the nagging. Pocket money earned with pride.",
      },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:image", content: "https://chorepot.co.uk/og-share.jpg" },
    ],
  }),
  component: Index,
});

function Index() {
  const navigate = useNavigate();
  const [inApk, setInApk] = useState(false);

  useEffect(() => {
    const apk = isRunningInApk();
    setInApk(apk);
    void supabase.auth.getUser().then(({ data }) => {
      if (data.user) {
        void navigate({ to: "/dashboard", replace: true });
      } else if (apk) {
        void navigate({ to: "/auth", replace: true });
      }
    });
  }, [navigate]);

  if (inApk) {
    return (
      <main className="auth-page flex items-center justify-center">
        <p className="text-sm font-semibold text-muted-foreground">Opening Chorepot…</p>
      </main>
    );
  }

  return <LandingPage />;
}
