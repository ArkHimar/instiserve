/** Shared shapes for list-sharing UI. */

export type ListShareRow = {
  id: string;
  permission: string;
  acceptedAt: Date | null;
  createdAt: Date;
  user: { id: string; email: string; name: string | null };
};
