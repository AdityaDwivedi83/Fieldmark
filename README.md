# Fieldmark — NPA Vehicle Tracker

A responsive vehicle register with user sign-in and shared cloud storage, built as a static site for GitHub Pages.

## Connect Supabase

1. Create a Supabase project for your organization.
2. In Supabase **SQL Editor**, run the contents of [`supabase-setup.sql`](supabase-setup.sql). This creates the vehicle table, access policies, and live-update support.
3. In **Project Settings → API**, copy the project URL and the publishable key (or legacy `anon` key). Put them in [`supabase-config.js`](supabase-config.js):

   ```js
   window.FIELDMARK_CONFIG = {
     supabaseUrl: 'https://YOUR_PROJECT.supabase.co',
     supabaseAnonKey: 'YOUR_PUBLISHABLE_OR_ANON_KEY'
   };
   ```

4. In **Authentication → URL Configuration**, add your GitHub Pages site URL to the allowed redirect URLs.
5. In **Authentication → Providers → Email**, keep email/password enabled. Turn off public sign-ups if only approved staff should access vehicle records.
6. In **Authentication → Users**, invite or create an account for each team member. They can sign in using the app's login screen.
7. Push all app files to your GitHub repository. In **Settings → Pages**, select **Deploy from a branch**, choose the `main` branch and `/(root)`, and save.

The app uses the Supabase publishable/anon key in the browser. This key is intended to be public; database security comes from the included row-level security policies. **Never put a Supabase `service_role` or secret key in this app or GitHub.** Anyone with an account in this Supabase project can view and manage the shared register, so use a dedicated project and provision accounts only for your organization.

## Features

- Email/password sign-in and sign-out.
- Shared cloud records with live updates for signed-in teammates.
- Add and edit registration, engine, chassis, model, borrower, recovery status, and optional notes.
- Mark a vehicle **Found** or return it to **Still active**.
- Search, status filters, fleet summaries, CSV export, and JSON backup/restore.
- Responsive layout for desktop and mobile browsers.

## Run locally

After setting up Supabase and `supabase-config.js`, serve the folder with any local static web server, or publish it to GitHub Pages. Serving over HTTP(S) is recommended for browser authentication; opening the HTML directly as a `file://` URL may not support Supabase redirects correctly.

## Files

- `index.html` — app layout and sign-in screen
- `styles.css` — responsive styling
- `app.js` — authentication, cloud data, search, status, and exports
- `supabase-config.js` — Supabase project URL and public browser key
- `supabase-setup.sql` — vehicle table and row-level security policies
