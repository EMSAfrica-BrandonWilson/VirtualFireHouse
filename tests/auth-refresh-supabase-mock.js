const user = id => ({ id, email: `${id}@example.test`, user_metadata: {} });
let session = { user: user('first'), access_token: 'token-1' };
let listener;
let holdProfiles = false;
let holdRoles = false;
let allowed = true;
const pendingProfiles = [];
const pendingRoles = [];

const profileResult = () => ({ data: [{ user_id: session?.user.id, display_name: 'Test User' }], error: null });
const roleResult = () => ({ data: allowed ? [{ role_name: 'system_admin' }] : [], error: null });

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
        if (table === 'user_roles') {
          return holdRoles ? new Promise(resolve => pendingRoles.push(resolve)) : Promise.resolve(roleResult());
        }
        throw new Error(`Unexpected table: ${table}`);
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
  releaseRoles(isAllowed) { allowed = isAllowed; holdRoles = false; pendingRoles.splice(0).forEach(resolve => resolve(roleResult())); },
  emit(event, id, token) {
    session = id ? { user: user(id), access_token: token } : null;
    listener(event, session);
  }
};
