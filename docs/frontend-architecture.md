# Frontend architecture

`src/App.vue` creates one schedule per app instance. It connects the views, manages dialog navigation and passes reactive state to each feature. A component can emit a user action such as `select` or `save` without knowing which dialog opens next.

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
| `sharing` | WhatsApp message formatting and copying |

## Adding a feature

1. Put the view and its composable together in the owning module. Keep input validation and asynchronous state in the composable. Pass reactive dependencies as refs when the value can change.
2. Put table and RPC calls in the module's `api.js`. Import the client and `result` from `src/shared/supabase.js`. For paginated reads, pass `readPages` a query factory with a stable sort order including a unique key.
3. For changes supported in both local and cloud mode, use `applyChange(updateLocal, writeRemote)`. The local callback returns a new schedule object. The remote callback writes the change and lets `useSchedule` reload the server state. See `rooms/useRooms.js` for a small example.
4. Add tests under `tests` and run `npm test` and `npm run build`. The Node tests run without Supabase credentials. Database checks in `tests/*.sql` run separately.

## Behavior to preserve

- Calendar search filters the visible sessions. Day deletion and week replacement operate on all rooms. WhatsApp sharing uses the room filter and ignores staff search.
- Membership controls access to session progress. Keep notes and completion state out of repeated sessions and week copies.
- Keep `src/shared/calendar.js` independent of Vue and browser-only imports. The Telegram reminder function also uses it.
- When both Supabase settings are empty, the app uses browser storage. A partially configured client must surface a configuration error so users do not accidentally edit a local copy.
