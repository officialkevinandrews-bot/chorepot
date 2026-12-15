/**
 * Decides whether deleting an account also removes the whole family.
 * Only the family's main parent may choose that; a family nobody can sign in to
 * any more is removed too, so no child data is left behind without an owner.
 */
export function shouldDeleteHousehold(params: {
  role: string | null;
  requested: boolean;
  otherMemberCount: number;
}): boolean {
  if (!params.role) return false;
  if (params.requested && params.role === "primary_parent") return true;
  return params.otherMemberCount === 0;
}
