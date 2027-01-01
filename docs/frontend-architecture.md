# Frontend architecture

## Nuxt entry point

The application uses Nuxt 4 with client-side rendering only. `app/app.vue` supplies the Arabic Nuxt UI locale and mounts the existing Vue schedule. `nuxt.config.ts` sets RTL direction, document metadata and the three public build settings from `.env.example`. Feature modules remain under `src/` while the migration is in progress.

Use Node 24 and `npm ci` for a clean checkout. The development dependencies also include a local Node 24 runtime for npm scripts. Run `npm run dev` locally, `npm run typecheck` for TypeScript, and `npm test` for the Node tests. Run `npm run build` to generate static files in `.output/public/`. Deploy that directory with a fallback to `index.html` for client-side navigation.

`app/assets/css/main.css` loads local font files, Tailwind's theme and utilities, and Nuxt UI. Tailwind Preflight is omitted to preserve the existing browser defaults used by `src/style.css`.

## Supabase

`app/plugins/supabase.client.ts` provides one typed connection per Vue app. In setup, use `useSupabase()` when local mode is supported or `useCloudClient()` in cloud-only features. Pass the client explicitly to services. `auth/useAuth.ts` owns the auth subscription. `schedule/useSchedule.js` checks membership and invalidates pending reads when the account changes.

After a schema change, sign in to the Supabase CLI and run `npm run db:types`, then `npm run typecheck`. The script reads the public schema from the hosted project identified by the app URL, independent of the CLI link. It writes `src/shared/database.types.ts`. Keep validation for JSONB responses such as `get_schedule` in the owning service.

## Schedule workspace

`src/App.vue` creates the workspace and selects the active dialog. Each feature owns its dialog title, form state and actions. Closing a dialog unmounts its form, so drafts and credentials stay local to that interaction.

`schedule/workspace.js` provides three groups of refs and actions per app instance. Feature containers call `useWorkspace()` to access `state` for data and permissions, `calendar` for dates and filters, and `dialogs` for navigation. Reusable views receive props and emit events.

## Where to work

| Directory under `src/modules` | Responsibility |
| --- | --- |
| `auth` | Sign-in, sign-out and Supabase account events |
| `schedule` | Schedule loading, local persistence, membership, calendar filters, views and week replacement |
| `sessions` | Session editing, repetition, deletion, progress and database field mapping |
| `rooms` | Room management and updates to assigned sessions |
| `teachers` | Directory loading, teacher management and Telegram invitations |
| `time-zones` | Time zone editing and deletion checks |
| `reminders` | Teacher reminder settings |
| `settings` | Switching between reminders and time zone settings |
| `sharing` | WhatsApp message formatting and copying |

## Adding a feature

1. Put the view and its composable together in the owning module. Keep input validation and asynchronous state in the composable. Pass reactive dependencies as refs when the value can change.
2. Put table and RPC calls in the module's `api.ts`. Import the `DatabaseClient` type and `result` from `src/shared/supabase.ts`. For paginated reads, pass `readPages` a query factory with a stable sort order including a unique key.
3. For changes supported in both local and cloud mode, use `applyChange(updateLocal, writeRemote)`. The local callback returns a new schedule object. The remote callback receives `(client, schedule)`, writes the change and lets `useSchedule` reload the server state. See `rooms/useRooms.js` for a small example.
4. Add tests under `tests` and run `npm test` and `npm run build`. The Node tests run without Supabase credentials. Database checks in `tests/*.sql` run separately.

## Adding a dialog

Use `schedule/ScheduleDialog.vue` for the native dialog, title, close controls and write errors. Register the feature component in `App.vue`. For a step inside an existing session workflow, extend `sessions/SessionDialog.vue` and the session view list in `App.vue`. Review permissions and the background refresh rule in `schedule/useDialogs.js`.

## Behavior to preserve

- Calendar search filters the visible sessions. Day deletion and week replacement operate on all rooms. WhatsApp sharing uses the room filter and ignores staff search.
- Membership controls access to session progress. Keep notes and completion state out of repeated sessions and week copies.
- Keep `src/shared/calendar.js` independent of Vue and browser-only imports. The Telegram reminder function also uses it.
- When both Supabase settings are empty, the app uses browser storage. A partially configured client must surface a configuration error so users do not accidentally edit a local copy.
