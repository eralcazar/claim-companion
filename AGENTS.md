# Project rules

- Bundled insurer PDF assets must be blank sanitized templates, with field values, defaults and non-widget annotations removed; uploaded patient-filled originals must never be published as assets.

- Official PDF autofill shares one browser engine across Requests, Formats and MILI; use explicit field associations, leave ambiguous mappings blank, and require review before download. Read-only exports use caller-scoped reads; assistant writes still require the server action function.

- Policy insurer choices use the existing insurer catalog query and active catalog names; preserve historical names on edit so a catalog change cannot silently replace an insurer.
- Assistant rebranding changes presentation and prompt identity only; retain existing component, route, function, permission and database identifiers to preserve compatibility.- The app has two usage modes (traditional and assistant-first) over the same routes, data and permissions; mode-specific chrome lives in the layout and the page outlet stays mounted across a switch, so in-progress input is never lost.
- Assistant actions run only through the server action function: validate input, check the caller's roles and patient relationship, write with the caller's own session, require an idempotency key and record an audit row; the AI model may only suggest an action key, never data or writes.
- Assistant drafts (prescriptions, insurer reports) are never inserted into clinical tables; they open the existing form prefilled for the professional to review and save.
- Files in private storage are opened with signed URLs or authenticated downloads, never public URLs; public URLs fail silently on private buckets.
- Staff see patient names only through the related-patient-names database function, which returns names for existing relationships and nothing else from the profile.
- Gate the authenticated layout on the current terms version and saved acceptance timestamp in the caller's profile; persist only after explicit confirmation so older acceptances never silently unlock a new version.
- Clinical writes by staff (appointments, prescriptions, study orders, patient notifications) are gated in the database by the caller-relationship function, never by role alone; patient pickers list only readable profiles plus related-patient names, so the UI cannot offer a patient the database will reject.
- The auth context reports loading until the signed-in user's roles are fetched; role-gated pages must wait for it before redirecting, or a direct page load bounces authorized users.
- Database functions that hash or sign must include the extensions schema in their search path; a public-only path breaks every save that passes through the integrity trigger.
- Access for a person who has not signed up yet is prepared as an admin-only pregrant row keyed by email and applied once by the signup trigger (verified-email providers only); never hardcode emails in code or policies, and a pregrant failure must never block signup.
- Monthly OCR overrides belong to admin-only pregrants and use UTC calendar windows; synchronization must preserve consumption within a window and leave purchased extra credits intact.
