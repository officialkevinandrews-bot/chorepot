import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export const deleteAccount = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ deleteHousehold: z.boolean() }).parse(d))
  .handler(async ({ data, context }) => {
    // The family is always looked up from the signed-in user, never taken from the request.
    const { deleteAccountFor } = await import("./account.server");
    return deleteAccountFor(context.userId, data.deleteHousehold);
  });
