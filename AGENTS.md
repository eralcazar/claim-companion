# Project rules

- Policy insurer choices use the existing insurer catalog query and active catalog names; preserve historical names on edit so a catalog change cannot silently replace an insurer.
- Assistant rebranding changes presentation and prompt identity only; retain existing component, route, function, permission and database identifiers to preserve compatibility.- The app has two usage modes (traditional and assistant-first) over the same routes, data and permissions; mode-specific chrome lives in the layout and the page outlet stays mounted across a switch, so in-progress input is never lost.
- Assistant actions run only through the server action function: validate input, check the caller's roles and patient relationship, write with the caller's own session, require an idempotency key and record an audit row; the AI model may only suggest an action key, never data or writes.
- Assistant drafts (prescriptions, insurer reports) are never inserted into clinical tables; they open the existing form prefilled for the professional to review and save.
- Files in private storage are opened with signed URLs or authenticated downloads, never public URLs; public URLs fail silently on private buckets.
- Staff see patient names only through the related-patient-names database function, which returns names for existing relationships and nothing else from the profile.
- Gate the authenticated layout on the current terms version and saved acceptance timestamp in the caller's profile; persist only after explicit confirmation so older acceptances never silently unlock a new version.
