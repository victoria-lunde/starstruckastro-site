# Starstruck Astro — account registration and private chart sync

## Implemented and verified in the project
- Supabase project: Starstruck Astro (nyphdmqpldyxfwhbrloe).
- Migration `20261218154654_starstruck_private_birth_profiles.sql` applied on December 18, 2026.
- `public.birth_profiles` contains one profile per authenticated account; foreign key cascades on account deletion.
- Row-level security enabled. SELECT, INSERT, UPDATE and DELETE only permitted for the currently authenticated owner. The authenticated role has only those four table grants, and anon/PUBLIC have none.
- Security advisor returned no findings at migration time; this is a configuration check, not a third-party audit.
- Frontend uses the project's publicly intended publishable key. Never put a secret/service-role key into client code, GitHub, or an email.
- A new user's first successful login opens HOME (collective daily sky), not the private chart form. MY ASTRO creates or restores the natal profile and MY SPACE loads its personal dashboard. A returning account can navigate directly to its saved chart. Optional reading level and default focus are saved in the same private profile; old profiles default to Beginner and Self. No new database field or additional data entry is required. On sign-out the profile in memory is cleared; chart details are not persisted in browser local storage. Auth sessions use Supabase's browser session persistence.
- Existing legacy browser-local chart data is not imported or silently erased. Users can create their chart once after login; no anonymous data is uploaded without consent.

## Required Auth dashboard configuration before inviting users
1. In [Starstruck Astro Supabase](https://supabase.com/dashboard/project/nyphdmqpldyxfwhbrloe), confirm email sign-in and new-user signups are enabled and set the site URL to the intended production origin `https://starstruckastro.com`. Add only the actual HTTPS staging/production origins that are needed.
2. Under Authentication → Email Templates, edit BOTH the Confirm signup and Magic link or OTP templates to deliver a one-time code. Use the subject "Your Starstruck sign-in code" and a message with `{{ .Token }}`. Do not send a magic link in place of the code, because the UI intentionally accepts a typed code.
3. Configure custom SMTP in Auth settings with a verified sender domain and credentials held only in the provider dashboard. Supabase's default email delivery is limited to authorized project team email addresses and two messages per hour; it is not suitable for inviting public users. Review provider quotas, rate limits, abuse protection and delivery diagnostics.
4. Test two different test emails in desktop and mobile browsers, including invalid and expired code, resend, sign-out, fresh browser restore, account isolation and chart deletion. Test network interruption and expired sessions; the app should not expose another account's chart or silently overwrite a failed load.
5. Implement complete account deletion before native store submission and update privacy policy, data retention, vendor disclosures and support contact. The current Delete my data control deletes the saved chart only; it does not delete the sign-in account.
6. Verify the real Render chart API separately. Its license/ephemeris activation remains gated; no chart is synthesized when the API is unavailable.

Official documentation:
- https://supabase.com/docs/guides/auth/auth-email-passwordless
- https://supabase.com/docs/guides/auth/auth-smtp
- https://supabase.com/docs/guides/database/postgres/row-level-security
