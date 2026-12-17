import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { shouldDeleteHousehold } from "./account-deletion";

const PROOF_BUCKET = "chore-proof";

async function removeProofPhotos(ownerId: string) {
  for (;;) {
    const { data, error } = await supabaseAdmin.storage
      .from(PROOF_BUCKET)
      .list(ownerId, { limit: 1000 });
    if (error) throw new Error("Could not remove proof photos.");
    if (!data?.length) return;
    const { error: removeError } = await supabaseAdmin.storage
      .from(PROOF_BUCKET)
      .remove(data.map((file) => `${ownerId}/${file.name}`));
    if (removeError) throw new Error("Could not remove proof photos.");
  }
}

async function cancelStripeSubscription(subscriptionId: string) {
  const key = process.env["STRIPE_SECRET_KEY"]?.trim();
  if (!key) {
    throw new Error(
      "Billing cancellation is temporarily unavailable, so nothing was deleted. Please cancel in Parent Settings or contact support@chorepot.co.uk.",
    );
  }
  const res = await fetch(
    `https://api.stripe.com/v1/subscriptions/${encodeURIComponent(subscriptionId)}`,
    { method: "DELETE", headers: { Authorization: `Bearer ${key}` } },
  );
  // 404 means the subscription is already gone, which is what we want.
  if (!res.ok && res.status !== 404) {
    console.error("Stripe cancel failed", res.status, await res.text());
    throw new Error(
      "We could not cancel your subscription, so nothing was deleted. Please try again.",
    );
  }
}

/** Erases the caller's account, and their whole family when the rule in account-deletion.ts says so. */
export async function deleteAccountFor(userId: string, deleteHouseholdRequested: boolean) {
  const { data: mine, error: roleError } = await supabaseAdmin
    .from("user_roles")
    .select("household_id,role")
    .eq("user_id", userId)
    .maybeSingle();
  if (roleError) throw new Error("Could not load your family.");

  const proofOwners = new Set<string>([userId]);
  let householdToDelete: string | null = null;

  if (mine) {
    const { data: members, error: membersError } = await supabaseAdmin
      .from("user_roles")
      .select("user_id")
      .eq("household_id", mine.household_id);
    if (membersError) throw new Error("Could not load your family.");
    const others = (members ?? []).filter((m) => m.user_id !== userId);
    if (
      shouldDeleteHousehold({
        role: mine.role,
        requested: deleteHouseholdRequested,
        otherMemberCount: others.length,
      })
    ) {
      householdToDelete = mine.household_id;
      for (const m of others) proofOwners.add(m.user_id);
    }
  }

  if (householdToDelete) {
    const { data: sub, error: subError } = await supabaseAdmin
      .from("household_subscriptions")
      .select("stripe_subscription_id")
      .eq("household_id", householdToDelete)
      .maybeSingle();
    if (subError) throw new Error("Could not load your subscription.");
    if (sub?.stripe_subscription_id) await cancelStripeSubscription(sub.stripe_subscription_id);
  }

  for (const ownerId of proofOwners) await removeProofPhotos(ownerId);

  if (householdToDelete) {
    const { error: inviteError } = await supabaseAdmin
      .from("family_invites")
      .delete()
      .eq("household_id", householdToDelete);
    if (inviteError) throw new Error("Could not delete your family.");
    // Removes the family's roles and subscription record with it.
    const { error: householdError } = await supabaseAdmin
      .from("households")
      .delete()
      .eq("id", householdToDelete);
    if (householdError) throw new Error("Could not delete your family.");
  }

  const deviceOwnerIds = householdToDelete ? Array.from(proofOwners) : [userId];
  const { error: deviceError } = await supabaseAdmin
    .from("push_devices")
    .delete()
    .in("user_id", deviceOwnerIds);
  if (deviceError) throw new Error("Could not delete your account.");
  await supabaseAdmin.from("user_roles").delete().eq("user_id", userId);
  await supabaseAdmin.from("profiles").delete().eq("id", userId);
  const { error: userError } = await supabaseAdmin.auth.admin.deleteUser(userId);
  if (userError) throw new Error("Could not delete your account.");

  return { ok: true as const, householdDeleted: Boolean(householdToDelete) };
}
