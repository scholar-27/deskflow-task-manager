# DeskFlow
QR-based daily task manager and SOP system (static site + Supabase).

## Setup
1. Create a free Supabase project. In SQL Editor, run `supabase/schema.sql` once.
2. Authentication settings: turn **off** new user sign-ups. Add users under Authentication > Users.
3. Assign roles in SQL Editor:
   `update profiles set role='primary', name='Your Name' where id=(select id from auth.users where email='you@example.com');`
   Roles: `admin`, `primary`, `backup`. Use one `primary`.
4. Put the Project URL and anon/publishable key in `js/config.js`. Never use the service_role key.
5. Push these files to a GitHub repo, then Settings > Pages > Deploy from branch > main / root.
6. Open the live site, go to **QR code**, download the PNG and print it. It stays valid while the URL is unchanged.

Get your employer's approval before storing company SOPs or data here. Do not put passwords in SOPs.

## Test checklist
- Each role can sign in; a user with no role is refused.
- Backup can start/complete tasks but cannot add, edit or delete.
- Add an urgent task: it appears first.
- Yesterday's unfinished task shows "carried forward".
- Routines appear once per day/week/month.
- Upload and open an SOP file; signed out, it is not reachable.
- Set "On Leave": backup sees the warning.
- CSV export, print to PDF, QR scan on a phone.

## Limits
- Routine tasks are created when someone opens the app (weekly from Monday, monthly from the 1st). Days nobody opens it are not back-filled.
- Reports show completions in the range plus everything still open.
- Word and Excel files download; they are not previewed.
