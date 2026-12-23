export type WriteAccessResult =
  | { allowed: true }
  | { allowed: false; status: 401 | 403 | 503; message: string };

type AuthResult = { userId: string | null; error: unknown };
type RoleResult = { roles: string[] | null; error: unknown };

export async function checkWriteAccess(
  authenticate: () => Promise<AuthResult>,
  getRoles: (userId: string) => Promise<RoleResult>,
): Promise<WriteAccessResult> {
  const auth = await authenticate();
  if (auth.error || !auth.userId) {
    return { allowed: false, status: 401, message: 'A valid user session is required.' };
  }

  const result = await getRoles(auth.userId);
  if (result.error || !result.roles) {
    return { allowed: false, status: 503, message: 'Unable to verify user permissions.' };
  }
  if (result.roles.length > 1 || result.roles.some(role => !['user', 'administrator', 'system_admin'].includes(role))) {
    return { allowed: false, status: 403, message: 'This account does not have permission to change records.' };
  }

  return { allowed: true };
}
