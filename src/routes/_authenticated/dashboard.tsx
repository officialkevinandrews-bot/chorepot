import { useEffect } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { queryOptions, useSuspenseQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Dashboard } from "@/features/family/dashboard";
import { OnboardingWizard } from "@/features/family/onboarding-wizard";
import { fetchAuthenticatedFamily } from "@/features/family/family-client";
import {
  isAttributionSyncedForUser,
  markAttributionSyncedForUser,
  parseAttributionFromUrl,
  readStoredAttribution,
} from "@/features/family/attribution";
import { recordSignupAttribution } from "@/features/family/admin.functions";

const familyQuery = queryOptions({
  queryKey: ["family"],
  queryFn: () => fetchAuthenticatedFamily(),
  refetchInterval: 15000,
});

export const Route = createFileRoute("/_authenticated/dashboard")({
  staticData: { sitemap: false },
  loader: ({ context }) => context.queryClient.ensureQueryData(familyQuery),
  head: () => ({
    meta: [
      { title: "Your family dashboard | Chorepot" },
      {
        name: "description",
        content: "Manage family chores, approve little wins and grow pocket money savings.",
      },
      { property: "og:title", content: "Your family dashboard | Chorepot" },
      {
        property: "og:description",
        content: "Chores, savings and little wins for your whole family.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: FamilyDashboard,
});

function FamilyDashboard() {
  const { data, refetch } = useSuspenseQuery(familyQuery);

  // Sync first-party parent acquisition attribution once per signed-in parent account.
  // Never runs for child accounts.
  useEffect(() => {
    if (data?.role === "child" || typeof window === "undefined") return;
    let cancelled = false;
    void (async () => {
      try {
        const uid = data?.userId ?? (await supabase.auth.getUser()).data.user?.id;
        if (!uid || cancelled || isAttributionSyncedForUser(uid)) return;
        const stored =
          readStoredAttribution() ??
          parseAttributionFromUrl(
            window.location.search,
            window.location.pathname,
            document.referrer,
          );
        await recordSignupAttribution({ data: stored });
        if (!cancelled) {
          markAttributionSyncedForUser(uid);
        }
      } catch {
        // Non-fatal: never interrupt parent experience if telemetry fails
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [data?.userId, data?.role]);

  const needsOnboarding =
    !data ||
    (data.role !== "child" &&
      data.members.filter((m) => m.role === "child").length === 0 &&
      !data.config?.onboardingCompleted);

  if (needsOnboarding) {
    return <OnboardingWizard family={data ?? null} onComplete={() => void refetch()} />;
  }

  return <Dashboard family={data} onRefresh={() => void refetch()} />;
}
