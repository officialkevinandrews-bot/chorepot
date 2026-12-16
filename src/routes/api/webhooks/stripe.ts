import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/webhooks/stripe")({
  staticData: { sitemap: false },
  server: {
    handlers: {
      POST: async ({ request }) => {
        try {
          const rawBody = await request.text();
          const signature = request.headers.get("stripe-signature");
          const { handleStripeWebhookEvent } = await import("@/features/family/billing.server");
          const result = await handleStripeWebhookEvent(rawBody, signature);
          return new Response(JSON.stringify({ ok: result.ok, message: result.message }), {
            status: result.status,
            headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
          });
        } catch (err) {
          console.error("Stripe webhook error:", err);
          return new Response(JSON.stringify({ ok: false, error: "Webhook processing failed." }), {
            status: 500,
            headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
          });
        }
      },
    },
  },
});
