import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const endpointPath = '/functions/v1/guest-registration-notifications';
const invocationTimeoutMs = 80_000;

export async function runGuestNotificationScheduler({ env = process.env, fetchImpl = fetch, logger = console } = {}) {
  const projectUrl = env.GUEST_NOTIFICATION_PROJECT_URL;
  const anonKey = env.GUEST_NOTIFICATION_ANON_KEY;
  const schedulerSecret = env.GUEST_NOTIFICATION_SCHEDULER_SECRET;
  if (!projectUrl || !anonKey || !schedulerSecret) {
    logger.error('Guest notification scheduler is not configured.');
    return 1;
  }

  let projectOrigin;
  try {
    const parsed = new URL(projectUrl);
    if (parsed.protocol !== 'https:' || !parsed.hostname.endsWith('.supabase.co') || parsed.username || parsed.password || parsed.pathname !== '/' || parsed.search || parsed.hash) {
      throw new Error('invalid URL');
    }
    projectOrigin = parsed.origin;
  } catch {
    logger.error('Guest notification scheduler project URL must be a valid HTTPS Supabase project origin.');
    return 1;
  }

  try {
    const response = await fetchImpl(`${projectOrigin}${endpointPath}`, {
      method: 'POST',
      headers: {
        apikey: anonKey,
        authorization: `Bearer ${schedulerSecret}`,
        'content-type': 'application/json',
      },
      body: '{}',
      signal: AbortSignal.timeout(invocationTimeoutMs),
    });
    if (!response.ok) {
      await response.body?.cancel();
      logger.error(`Guest notification worker returned HTTP ${response.status}.`);
      return 1;
    }

    const result = await response.json().catch(() => null);
    if (!result || !Number.isInteger(result.sent) || result.sent < 0 || !Number.isInteger(result.failed) || result.failed !== 0) {
      logger.error('Guest notification worker returned an invalid or failed delivery result.');
      return 1;
    }
    logger.info(`Guest notification worker completed; sent=${result.sent}, failed=${result.failed}.`);
    return 0;
  } catch {
    logger.error('Guest notification worker request failed; the durable outbox will be retried on a later schedule.');
    return 1;
  }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
  process.exitCode = await runGuestNotificationScheduler();
}
