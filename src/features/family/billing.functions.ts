import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export const createStripeCheckout = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z
      .object({
        childCount: z.number().int().min(1).max(20),
        period: z.enum(["monthly", "yearly"]),
        successUrl: z.string().url(),
        cancelUrl: z.string().url(),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    const { createStripeCheckoutForUser } = await import("./billing.server");
    return createStripeCheckoutForUser({
      userId: context.userId,
      childCount: data.childCount,
      period: data.period,
      successUrl: data.successUrl,
      cancelUrl: data.cancelUrl,
    });
  });

export const createStripePortal = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ returnUrl: z.string().url() }).parse(d))
  .handler(async ({ data, context }) => {
    const { createStripePortalForUser } = await import("./billing.server");
    return createStripePortalForUser({
      userId: context.userId,
      returnUrl: data.returnUrl,
    });
  });

export const verifyGooglePlayPurchase = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z
      .object({
        purchaseToken: z.string().min(10),
        basePlanId: z.string().nullable().optional(),
        licensedChildren: z.number().int().min(1).max(20).nullable().optional(),
        billingPeriod: z.enum(["monthly", "yearly"]).nullable().optional(),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    const { verifyGooglePlayPurchaseForUser } = await import("./billing.server");
    return verifyGooglePlayPurchaseForUser({
      userId: context.userId,
      purchaseToken: data.purchaseToken,
      basePlanId: data.basePlanId ?? null,
      licensedChildren: data.licensedChildren ?? null,
      billingPeriod: data.billingPeriod ?? null,
    });
  });
