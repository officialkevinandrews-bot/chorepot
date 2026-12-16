import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/webhooks/google-play-rtdn")({
  staticData: { sitemap: false },
  server: {
    handlers: {
      POST: async ({ request }) => {
        try {
          const rawBody = await request.text();
          const url = new URL(request.url);
          const token = url.searchParams.get("token") ?? request.headers.get("x-rtdn-token");
          const { handleGooglePlayRtdnWebhook } = await import("@/features/family/billing.server");
          const result = await handleGooglePlayRtdnWebhook(rawBody, token);
          return new Response(JSON.stringify({ ok: result.ok, message: result.message }), {
            status: result.status,
            headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
          });
        } catch (err) {
          console.error("Google Play RTDN webhook error:", err);
          return new Response(JSON.stringify({ ok: false, error: "RTDN processing failed." }), {
            status: 500,
            headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
          });
        }
      },
    },
  },
});
