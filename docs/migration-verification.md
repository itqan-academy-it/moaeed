# Nuxt migration verification

Verified on 2027-01-02 against the working tree based on `13d38cf` on `migration/nuxt-csr-pwa`, including the uncommitted UI changes. Tests used Node 24 and headless Chrome 159 on Windows with temporary profiles. The local preview served generated files on loopback. Cloud browser checks used simulated Supabase responses.

## Production build

- [x] Nuxt typecheck and all 36 Node tests passed. Production generation succeeded in both local and configured modes. Each service worker listed 60 assets. The output included HTML, Nuxt bundles, both icons, the manifest and the worker.
- [x] Chrome rendered the client calendar. The local run reported no console warnings or errors. Nuxt reported a deprecated CSS sourcemap option during generation.
- [ ] Repeat direct URL checks on the deployed HTTPS host using the [deployment checklist](frontend-architecture.md#static-deployment-checklist). No staging host was available.

## Browser checks

- [x] Checked RTL direction at desktop width and navigation at 375 × 812. The mobile document measured 375px wide. Switched week and list views, moved between weeks, selected days, searched by teacher and filtered by room. The demo schedule showed seven sessions and the selected room showed one.
- [x] Added and renamed a local room, created and edited a session, reloaded both and checked their saved names. Direct local requests to teachers and settings returned to the calendar. Temporary browser profiles isolated the test records.
- [x] Opened the editor with Enter and checked initial title focus, invalid submission, Escape, cancel and save. A simulated delayed Supabase write kept the editor open when Escape was pressed.
- [x] With simulated accounts, opening rooms as a guest led to login. An editor returned to rooms, opened the teacher hover menu and edit form, visited settings and used reload, Back and Forward. Signing out prevented protected content from appearing on Back. The viewer landed on the calendar without editing controls.
- [ ] Repeat the previous role and persistence checks against real staging editor and viewer accounts. Simulated responses cannot verify deployed database permissions or writes.

## Installation, offline use and updates

- [x] Verified the Arabic manifest, 192px and 512px icons, root worker scope and page control after reload. Chrome reported no installability errors with a regular temporary profile.
- [x] Installed and launched the PWA using Chrome automation with standalone mode selected. Confirmed standalone display, RTL direction, offline calendar launch and navigation to the saved room. Uninstalled the test app.
- [ ] On a physical iPhone or iPad, open the HTTPS site in Safari, choose Share → Add to Home Screen, launch from the icon and verify standalone navigation and RTL layout.
- [x] Local offline reload retained edited sessions and rooms. With simulated cloud responses, disconnecting displayed the offline notice. Cache Storage contained same-origin assets without Supabase API responses. Reconnecting triggered another schedule read. The intentional offline request failure appeared in the console.
- [x] Tested two generated local releases on one origin with a release marker in the second HTML response. The update waited while a dialog was open. Accepting the prompt loaded the new release, left the second tab running and removed the old cache.
- [x] Fixed a missing remote checkmark by passing the bundled Lucide icon to the shared select. Confirmed the selected option rendered an SVG with no console errors after updating.

## Repeating verification

Use `npm ci` on a clean checkout, then `npm run typecheck`, `npm test`, `npm run build` and `npm run preview`. Use separate browser profiles for local and cloud runs. Leave both Supabase settings blank for local mode. Rebuild with the staging URL and publishable key for live checks. Use disposable records and remove them afterward.
