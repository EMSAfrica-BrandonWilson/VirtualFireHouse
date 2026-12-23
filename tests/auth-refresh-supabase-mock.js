const user = id => ({ id, email: `${id}@example.test`, user_metadata: {} });
let session = { user: user('first'), access_token: 'token-1' };
let listener;
let holdProfiles = false;
let holdRoles = false;
let role = 'system_admin';
let roleError = false;
const pendingProfiles = [];
const pendingRoles = [];

const profileResult = () => ({ data: [{ user_id: session?.user.id, display_name: 'Test User' }], error: null });
const roleResult = (nextRole = role, hasError = roleError) => ({
  data: hasError ? null : nextRole ? [{ role_name: nextRole }] : [],
  error: hasError ? { message: 'Role lookup failed' } : null,
});

const client = {
  auth: {
    getSession: async () => ({ data: { session }, error: null }),
    getUser: async () => ({ data: { user: session?.user ?? null } }),
    onAuthStateChange(callback) {
      listener = callback;
      return { data: { subscription: { unsubscribe() {} } } };
    }
  },
  from(table) {
    const query = {
      select() { return this; },
      eq() { return this; },
      order() { return this; },
      limit() {
        if (table === 'profiles') {
          return holdProfiles ? new Promise(resolve => pendingProfiles.push(resolve)) : Promise.resolve(profileResult());
        }
        throw new Error(`Unexpected table: ${table}`);
      },
      then(resolve, reject) {
        if (table !== 'user_roles') return Promise.reject(new Error(`Unexpected table: ${table}`)).then(resolve, reject);
        const result = holdRoles ? new Promise(resolve => pendingRoles.push({ resolve })) : Promise.resolve(roleResult());
        return result.then(resolve, reject);
      }
    };
    return query;
  }
};

export const isSupabaseFallback = false;
export const getSupabaseClient = () => client;
export const resetSupabaseClient = () => {};
export const mockAuth = {
  hold() { holdProfiles = true; holdRoles = true; },
  releaseProfiles() { holdProfiles = false; pendingProfiles.splice(0).forEach(resolve => resolve(profileResult())); },
  releaseRoles(isAllowed) { role = isAllowed ? 'system_admin' : null; roleError = false; holdRoles = false; pendingRoles.splice(0).forEach(request => request.resolve(roleResult())); },
  holdRoleRequests() { holdRoles = true; },
  resolveRoleRequest(index, nextRole, hasError = false) {
    const [request] = pendingRoles.splice(index, 1);
    if (!request) throw new Error(`No pending role request at index ${index}`);
    request.resolve(roleResult(nextRole, hasError));
  },
  pendingRoleCount() { return pendingRoles.length; },
  setRole(nextRole) { role = nextRole; roleError = false; },
  failRoles() { roleError = true; holdRoles = false; pendingRoles.splice(0).forEach(request => request.resolve(roleResult())); },
  emit(event, id, token) {
    session = id ? { user: user(id), access_token: token } : null;
    listener(event, session);
  }
};
