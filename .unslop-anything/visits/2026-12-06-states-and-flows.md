# States, flows and hostile data (2026-12-06)

Scope: error and dead-end screens, the login and code steps, search failure and empty results, contact reveal limits, report, photo upload, MFA, install help, session expiry; then data that is not the tidy seed (very long, unbroken, mixed Hebrew and Arabic, markup, emoji, one letter, 55 doctors on one search).
Method: each state forced on the local stack by answering its API call with the failure, then 375 light, 375 dark and 1280 screenshots and the DOM probe.

## Fixed
- A very long unbroken name pushed the dashboard card 178px sideways at 375 and was cut off in the admin list.
- Names accepted bidi overrides and zero-width characters (one name could read as another's): rejected at signup and profile save.
- A failed search had no way to try again; a platform error page was reported as a lost connection.
- The expired code step said "start again" with no way to do it.
- "Error connecting to the server" said the server when the network was the problem; one wording now.
- A rejected photo was not announced to a screen reader.
- The browser check could spin up to 15 seconds in silence; it now explains itself after 4.
- A page that bounced a visitor to the login gave no reason.

## Checked and fine
- Markup and script in a name or bio is shown as text (no execution, no element).
- 404, offline, error boundary, install help dialog, report, reveal limit, MFA steps, delete-request (native confirm): readable, named, no overflow.
- 55 doctors on one search and in the admin list page and count correctly.

## Open
- The login `next` parameter is set by the proxy but never used after sign-in: people land on the dashboard, not the page they asked for. A behaviour and open-redirect decision, not changed here.
- Rows saved before the name rule may still hold hidden characters; not scanned.
- Performance against production and screen readers: not done.
