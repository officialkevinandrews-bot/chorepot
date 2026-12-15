<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Family app architecture
- Store all money as integer pence; formatting is presentation-only to avoid rounding errors.
- Household membership roles live separately from profiles; database functions authorize and atomically apply chore approvals and payments.
- Public home is a marketing landing page with no interactive sample household; household data loads only under the authenticated dashboard, and sample families live in src/test/ so no fixture ships to visitors.
- Family state uses an atomic household JSON document with a row lock; clients refresh it after actions and every 15 seconds.
- Installability is manifest-only; the dedicated Firebase worker handles alerts without caching the app shell.
- Sitemap URLs derive from required route staticData.sitemap decisions via src/lib/sitemap.ts; exclude private subtrees and auth flows to keep discovery public-only.
- Subscription prices are computed only by subscriptionPence in src/features/family/model.ts; pages display its result so marketing and billing can never disagree.
- Landing page media (walkthrough video, app screenshots) are CDN assets referenced through src/assets/*.asset.json pointers, keeping binaries out of the repository.
- Suggested chore plans come only from the rule-based library in src/features/family/chore-plan.ts (no model calls) and are priced through calculateChildBudgetSplit, so a plan's total and the auto-split budget can never disagree.
- Clearing a chore list goes through clearChoreList in src/features/family/model.ts; chores flagged `removed` stay in family state only for approval, and screens read chores through activeChores, so a cleared chore never reappears on a schedule or in a budget.
- Account and household deletion runs only through the deleteAccount server function (src/features/family/account.functions.ts → account.server.ts), with the household-removal rule in account-deletion.ts; new backend logic is server functions, not edge functions, per the platform's stack rule.
- household_subscriptions is written only by the server (service role) and the household-insert trigger; clients read it, so entitlement can't be forged.
