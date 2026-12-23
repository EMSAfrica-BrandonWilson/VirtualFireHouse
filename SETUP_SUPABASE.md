# Supabase Configuration

To run the application with Supabase, you need to configure the environment variables.

1.  Create a file named `.env` in the root directory (`e:\VirtualFireHouse\virtualfirehouse`).
2.  Add the following content to the `.env` file:

```env
VITE_SUPABASE_URL=your_supabase_project_url
VITE_SUPABASE_ANON_KEY=your_supabase_anon_key
```

## Where to find these values?

1.  Go to your [Supabase Dashboard](https://supabase.com/dashboard).
2.  Select your project.
3.  Go to **Settings** -> **API**.
4.  Copy the **Project URL** and paste it as `VITE_SUPABASE_URL`.
5.  Copy the **anon** / **public** key and paste it as `VITE_SUPABASE_ANON_KEY`.

## Restart the Server

After creating the `.env` file, you must restart the development server for the changes to take effect:

1.  Stop the current server (Ctrl+C).
2.  Run `pnpm dev` again.

## Visitor Statistics Table

If the application reports `Could not find the table 'public.visitor_statistics' in the schema cache`, apply the migration to the same Supabase project configured in `.env`:

1. Open the Supabase Dashboard for that project and go to **SQL Editor**.
2. Open `supabase/migrations/20261214_create_visitor_statistics.sql` in this repository and run its contents.
3. Wait briefly for the API schema cache to reload, then refresh the application.

The migration creates the table and policies and requests a PostgREST schema-cache reload. Applying the migration to a different Supabase project will not resolve the error.

## Duty Roster Assignments

The shared duty roster assignment list requires `supabase/migrations/202612180003_create_duty_roster_assignments.sql` to be applied to the Supabase project configured in `.env`. Apply it through the project's migration workflow or run it in the project's SQL Editor, then refresh the application after the API schema cache reloads. Authenticated users can read and manage all assignments.

## Guest access (not ready for production)

Guest registration and approval are under development. The guest access setting defaults to disabled; do not enable it or deploy these changes until all database functions, storage policies and deployed Edge Functions have been audited and the full access flow has been tested. Migration `202612220001_guest_access_foundation.sql` requires `storage.objects` to exist with row-level security enabled and aborts rather than silently skipping its storage guards. The schema-only export used for local testing does not include every Auth or Storage object or the deployed Edge Functions. Migration `202612220006_guest_legacy_role_rpc_guards.sql` also blocks pending and guest accounts from receiving legacy role, functional-area, or rank authorization while the feature is enabled; its SQL regression is in `supabase/tests/guest_legacy_role_rpc_guards.sql`.

Migration `202612230001_guest_notifications_email_only.sql` pauses WhatsApp notifications: new registration events create email deliveries only, and the worker cannot claim existing WhatsApp deliveries. Existing WhatsApp contacts and deliveries remain stored for a future decision; the administrator status counts only email deliveries. The notification worker requires the server-side Edge Function secrets `RESEND_API_KEY`, `GUEST_NOTIFICATION_EMAIL_FROM`, and a randomly generated `GUEST_NOTIFICATION_SCHEDULER_SECRET`. Supabase supplies `SUPABASE_URL` and `SUPABASE_SECRET_KEYS`; the worker uses the default secret key only on the server, as an `apikey` header for its database RPCs.

An opt-in Supabase Cron example is provided at `supabase/schedulers/guest-registration-notifications.sql`; it is not a migration and is **not safe for production**. Supabase documents that `pg_net` stores request headers in its queue and that database roles able to use pg_net can read them; project-level RLS/grants cannot remove that access. Thus the dedicated scheduler bearer secret in this example is temporarily exposed to those roles even though it is stored encrypted in Vault at rest. The service-role key is not sent, and the dedicated key only authorizes this worker, but this does not eliminate the queue exposure. Use the script only in an isolated test project where all database roles are trusted; for production, use a trusted external scheduler with the dedicated secret held outside the database/pg_net queue. The example must be run manually as the `postgres` database role after enabling `pg_cron` and `pg_net`, deploying the worker, setting `GUEST_NOTIFICATION_SCHEDULER_SECRET` as an Edge Function secret, and adding Vault secrets named `guest_notification_project_url`, `guest_notification_anon_key` and `guest_notification_scheduler_secret`. It replaces only the named job and runs once a minute; each invocation is bounded to one delivery. Each database RPC/provider request times out after 15 seconds, so the four sequential calls have a 60-second maximum against the 75-second pg_net request timeout; actual hosted timeouts and scheduling permissions have not been integration-tested. Check `cron.job` and `cron.job_run_details` in the isolated project to verify execution. Remove the job with `SELECT cron.unschedule(jobid) FROM cron.job WHERE jobname = 'guest-registration-notifications';`. The function gateway has `verify_jwt = false`, so the handler requires the separate bearer secret on every request. Never reuse or send the service-role key in the scheduled request.

The feature remains disabled pending approval: do not deploy the function, enable guest access, or configure production secrets/schedules as part of this setup. Email sender verification and end-to-end registration delivery tests are still required. Notifications are delivered at least once, so retries may produce duplicates. The local equipment-report guard test creates rolled-back fixtures for legacy tables missing from the schema export; run it only against the isolated test database.

The guarded GitHub Actions polling example and its private setup, limitations and unverified assumptions are documented in `supabase/schedulers/README.md`. It is inactive until explicitly enabled and must not be configured on the current public repository; GitHub Actions is best-effort and may be unsuitable for the required notification volume or delivery SLO.
