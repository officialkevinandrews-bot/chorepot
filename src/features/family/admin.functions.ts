import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export const checkFounderAdminAccess = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { checkIsFounderAdminForUser } = await import("./admin.server");
    return checkIsFounderAdminForUser(context.userId);
  });

export const getFounderAnalytics = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z
      .object({
        range: z.enum(["7d", "30d", "90d", "all"]).default("30d"),
        excludeFounderOwned: z.boolean().default(true),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    const { fetchFounderAnalyticsForAdmin } = await import("./admin.server");
    return fetchFounderAnalyticsForAdmin({
      userId: context.userId,
      range: data.range,
      excludeFounderOwned: data.excludeFounderOwned,
    });
  });

export const updateHouseholdFounderFree = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z
      .object({
        householdId: z.string().uuid(),
        isFounderFree: z.boolean(),
        compedNote: z.string().max(160).nullable().optional(),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    const { setHouseholdFounderFreeForAdmin } = await import("./admin.server");
    return setHouseholdFounderFreeForAdmin({
      adminUserId: context.userId,
      householdId: data.householdId,
      isFounderFree: data.isFounderFree,
      compedNote: data.compedNote ?? null,
    });
  });

export const extendHouseholdTrial = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z
      .object({
        householdId: z.string().uuid(),
        extraDays: z.number().int().min(1).max(90),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    const { extendHouseholdTrialForAdmin } = await import("./admin.server");
    return extendHouseholdTrialForAdmin({
      adminUserId: context.userId,
      householdId: data.householdId,
      extraDays: data.extraDays,
    });
  });

export const toggleHouseholdTestAccount = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z
      .object({
        householdId: z.string().uuid(),
        isMarkedTest: z.boolean(),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    const { setHouseholdTestFlagForAdmin } = await import("./admin.server");
    return setHouseholdTestFlagForAdmin({
      adminUserId: context.userId,
      householdId: data.householdId,
      isMarkedTest: data.isMarkedTest,
    });
  });

export const togglePendingUserTestAccount = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z
      .object({
        userId: z.string().uuid(),
        isMarkedTest: z.boolean(),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    const { setUserTestFlagForAdmin } = await import("./admin.server");
    return setUserTestFlagForAdmin({
      adminUserId: context.userId,
      targetUserId: data.userId,
      isMarkedTest: data.isMarkedTest,
    });
  });

const attributionSchema = z.object({
  channel: z.enum([
    "YouTube",
    "TikTok",
    "Instagram",
    "Facebook",
    "Google Search",
    "Reddit",
    "Mumsnet",
    "WhatsApp",
    "X / Twitter",
    "Other Referral",
    "Direct",
  ]),
  utmSource: z.string().max(120).nullable(),
  utmMedium: z.string().max(120).nullable(),
  utmCampaign: z.string().max(120).nullable(),
  utmContent: z.string().max(120).nullable(),
  utmTerm: z.string().max(120).nullable(),
  referrerHost: z.string().max(160).nullable(),
  landingPath: z.string().max(160).nullable(),
  device: z.enum(["Android App", "Mobile Web", "Tablet Web", "Desktop Web"]),
  capturedAt: z.string().max(64),
});

export const recordSignupAttribution = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => attributionSchema.parse(d))
  .handler(async ({ data, context }) => {
    const { recordSignupAttributionForUser } = await import("./admin.server");
    return recordSignupAttributionForUser({
      userId: context.userId,
      attribution: data,
    });
  });
