/** The signed-in user (no password hash). */
export type AuthUser = {
  id: number;
  email: string;
  username: string | null;
  createdAt: Date;
  /** Role name from the Role table, e.g. 'ADMIN' or 'MEMBER'. */
  role: { name: string };
};
