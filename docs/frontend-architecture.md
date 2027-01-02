# Frontend architecture

## Nuxt entry point

The application uses Nuxt 4 with client-side rendering only. `app/app.vue` supplies the Arabic Nuxt UI locale and mounts the existing Vue schedule. `nuxt.config.ts` sets RTL direction, document metadata and the public build settings from `.env.example`. Each feature lives under `app/features/` and owns its components, composables and services.

Use Node 24 and `npm ci` for a clean checkout. The development dependencies also include a local Node 24 runtime for npm scripts. Run `npm run dev` locally, `npm run typecheck` for TypeScript, and `npm test` for the Node tests. Run `npm run build` to generate static files in `.output/public/` locally. Vercel uses `.vercel/output/static/` with its static preset. The Nitro build hook writes `sw.js` into the active preset’s public directory. Deploy that directory with a fallback to `index.html` for client-side navigation.

`app/assets/css/main.css` loads local font files, Tailwind's theme and utilities, and Nuxt UI. Tailwind Preflight is omitted to preserve the existing browser defaults used by `app/assets/css/schedule.css`.

## Supabase

`app/plugins/supabase.client.ts` provides one typed connection per Vue app. In setup, use `useSupabase()` when local mode is supported or `useCloudClient()` in cloud-only features. Pass the client explicitly to services. `auth/composables/useAuth.ts` owns the auth subscription. `schedule/composables/useSchedule.ts` checks membership and invalidates pending reads when the account changes.

After a schema change, sign in to the Supabase CLI and run `npm run db:types`, then `npm run typecheck`. The script reads the public schema from the hosted project identified by the app URL, independent of the CLI link. It writes `shared/types/database.types.ts`. Keep validation for JSONB responses such as `get_schedule` in the owning service.

## Schedule workspace

### Client-side routes

`app/components/ScheduleWorkspace.vue` keeps the calendar, session and schedule alive across page changes. The default layout serves the public calendar at `/` and the account form at `/login`. Management opens at `/dashboard/rooms`. The legacy `/dashboard` URL is an alias for rooms. The shared right sidebar in `app/components/AppSidebar.vue` gives editors direct links to the calendar, rooms, teachers and settings. Below 1200px the header opens the same links in a Nuxt UI drawer. Local mode shows the calendar and rooms. Feature modules own the forms and panels. Calendar actions still use dialogs.

`app/middleware/access.global.ts` and `app/composables/useWorkspaceNavigation.ts` share the redirect rules in `app/features/auth/access.ts`. On direct entry the dashboard waits for session and membership resolution before mounting its page. Local mode allows only room management. Supabase policies enforce data access. Static hosting must serve the SPA entry point for direct route requests.

`app/composables/useWorkspace.ts` provides three groups of refs and actions per app instance. Feature containers call `useWorkspace()` to access `state` for data and permissions, `calendar` for dates and filters, and `dialogs` for navigation. Reusable views receive props and emit events.

## Where to work

| Directory under `app/features` | Responsibility |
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
| `teacher-portal` | Linked teacher profile, personal schedule and countdowns at `/my-sessions` |
| `notifications` | Teacher device permission, subscription registration and sign-out cleanup |
| `pwa` | Installation prompts, connection status and worker updates |

## File conventions

- Use `components/` for feature views, `composables/use*.ts` for reactive workflows, `services/` for persistence and `utils/` for pure helpers. Keep feature-specific contracts in `types.ts`.
- Put reusable UI in `app/components/shared/` and application-wide composables in `app/composables/`. Keep runtime-independent data contracts in `shared/types/`.
- Use `#shared/` for shared imports in the app. The package imports map also resolves this alias in Node tests. Supabase functions use relative imports so they can run outside Nuxt.

## Adding a feature

1. Put the view and its composable together in the owning module. Keep input validation and asynchronous state in the composable. Pass reactive dependencies as refs when the value can change.
2. Put table and RPC calls in the feature's `services/api.ts`. Import the `DatabaseClient` type and `result` from `app/services/supabase.ts`. For paginated reads, pass `readPages` a query factory with a stable sort order including a unique key.
3. For changes supported in both local and cloud mode, use `applyChange(updateLocal, writeRemote)`. The local callback returns a new schedule object. The remote callback receives `(client, schedule)`, writes the change and lets `useSchedule` reload the server state. See `rooms/composables/useRooms.ts` for a small example.
4. Add tests under `tests` and run `npm test` and `npm run build`. The Node tests run without Supabase credentials. Database checks in `tests/*.sql` run separately.

Keep feature-only styles next to the owning Vue component and load them with a style source tag. The application stylesheet owns shared layout, typography and controls.

## Nuxt UI controls

Use `AppButton` for feature actions. It forwards attributes and events to `UButton` and defaults to the primary action. Set `type="submit"` explicitly for form submission. Use `UInput` for text fields and focus its exposed `inputRef` when opening an editor. Use `AppSelect` for choices and `UDropdownMenu` for actions. The select wraps Nuxt UI’s `USelect` and preserves numeric offsets, null filters and empty room names. Date and numeric time inputs use native browser controls.

## Adding a dialog

Use `app/components/shared/ScheduleDialog.vue` for the shared Nuxt UI modal, title, close controls and write errors. Register the feature component in `ScheduleWorkspace.vue`. For a step inside an existing session workflow, extend `sessions/components/SessionDialog.vue` and the session view list in `ScheduleWorkspace.vue`. Review permissions and the background refresh rule in `app/composables/useDialogs.ts`.

## Behavior to preserve

- Calendar search filters the visible sessions. Day deletion and week replacement operate on all rooms. WhatsApp sharing uses the room filter and ignores staff search.
- Membership controls access to session progress. Keep notes and completion state out of repeated sessions and week copies.
- Keep `shared/utils/calendar.js` independent of Vue and browser-only imports. The Telegram reminder function also uses it.
- When both Supabase settings are empty, the app uses browser storage. A partially configured client must surface a configuration error so users do not accidentally edit a local copy.

## Installing and updating the PWA

Run `npm run build` to generate the client app and then create `sw.js` from its static files. Deploy the complete output at the origin root over HTTPS. Serve `sw.js` with revalidation enabled, and serve the manifest and worker directly before applying the SPA fallback. Use `npm run preview` on localhost to check installation. Development mode skips worker registration.

The worker precaches the public HTML shell, icons, manifest and selected Nuxt assets. It never adds API responses to the cache. Local schedules still use browser storage. Shared schedules require connectivity and refresh on reconnection when the workspace is idle. Register new offline paths in `shared/utils/appRoutes.js`. The build embeds those paths in the worker. Dashboard navigation and local access also use this list.

The calendar shows an install button when the browser offers installation. On iOS use Share → Add to Home Screen. The calendar offers waiting updates outside dialogs and disables activation during saves. Accepting an update reloads the current tab. Other tabs keep running until reloaded.

### Static deployment checklist

1. Set `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` together for a shared schedule. Leave both unset for browser-local mode. Set `TELEGRAM_BOT_USERNAME` for teacher invitations. These values are public in the generated files. Keep service-role keys and bot tokens out of the frontend.
2. Run `npm ci` followed by `npm run build`. The npm build step generates the service worker after Nuxt generates the static files. Rebuild after changing configuration.
3. Publish the generated public directory as one release. Serve `/sw.js` as JavaScript with `Cache-Control: no-cache`, and revalidate HTML, the manifest and `/_nuxt/builds/latest.json`. Reserve long-lived immutable caching for fingerprinted assets. Missing JavaScript and CSS files should return 404.
4. Check direct loads of `/login` and `/dashboard/rooms`, signed-out redirects and editor access. Once the worker is active, reopen the calendar offline and verify the connection notice. Reconnect and check that the schedule refreshes. On the next release confirm the update prompt appears on the calendar.
