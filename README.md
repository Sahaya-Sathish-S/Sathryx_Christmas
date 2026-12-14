# SATHRYX Christmas Website

A responsive Flask website with a video introduction, festive home page, and email/password login powered by Supabase Auth. Signed-in users are redirected to a personalized Christmas dashboard with a Christmas Crib (Kudil) scene editor, bilingual Christmas quiz, and combined leaderboard. The Flask server calls the Auth HTTPS endpoints with Python's standard library, so the Supabase Python SDK and its native crypto dependencies are not needed.

## Supabase setup

1. Create a project at [supabase.com/dashboard](https://supabase.com/dashboard).
2. In **Project Settings → API Keys** (or **Connect**), copy the **Project URL**, **Publishable key**, and a server-only **Secret key**. The publishable key is used for Auth; the secret key is used only by Flask to save/read the score table. Never put the secret key in HTML or JavaScript.
3. Open **SQL Editor**, run [`supabase/schema.sql`](supabase/schema.sql), [`supabase/crib_submissions.sql`](supabase/crib_submissions.sql), [`supabase/quiz_attempts.sql`](supabase/quiz_attempts.sql), [`supabase/leaderboard.sql`](supabase/leaderboard.sql), and [`supabase/christmas_wishes.sql`](supabase/christmas_wishes.sql). The leaderboard migration preserves and backfills existing Crib results and completed/disqualified quiz attempts. Its RPC functions atomically reserve each activity once per user. The wishes table is private to the server and stores the participant's account name and wish text.

If an administrator deletes a Crib row from `public.crib_submissions`, the updated app reconciles that user's cached leaderboard state on their next Crib/leaderboard visit. Re-run `supabase/leaderboard.sql` after deploying this update to install the database trigger for immediate synchronization on future deletes.
4. In **Authentication → URL Configuration**, set the local Site URL to `http://127.0.0.1:5000`. Add the production domain later when deploying.
5. To let users sign in immediately without a confirmation email, open **Authentication → Sign In / Providers** and turn **Confirm email** off in the **User Signups** section. This is a separate section on the main Sign In / Providers page, not inside the Email provider settings panel. Supabase will then allow sign-in immediately and treat the supplied address as confirmed. This also means users can register with an email address they do not own.
6. Copy `.env.example` to `.env` and fill in the values:

   ```dotenv
   SECRET_KEY=<a-long-random-secret>
   SUPABASE_URL=https://<project-ref>.supabase.co
   SUPABASE_PUBLISHABLE_KEY=sb_publishable_<your-key>
   SUPABASE_SECRET_KEY=sb_secret_<your-server-only-key>
   COOKIE_SECURE=false
   FLASK_DEBUG=false
   GEMINI_API_KEY=<your-Gemini-API-key>
   GEMINI_MODEL=gemini-3.6-flash
   GEMINI_FALLBACK_MODEL=gemini-3.5-flash-lite
   GOOGLE_DRIVE_CLIENT_ID=<Google-OAuth-client-ID>
   GOOGLE_DRIVE_CLIENT_SECRET=<Google-OAuth-client-secret>
   GOOGLE_DRIVE_REFRESH_TOKEN=<server-only-offline-refresh-token>
   GOOGLE_DRIVE_OWNER_EMAIL=sathryx@gmail.com
   GOOGLE_DRIVE_REDIRECT_URI=http://127.0.0.1:5000/google/drive/callback
   ```

   Keep `.env` private and out of source control. For an HTTPS deployment set `COOKIE_SECURE=true` and configure the same variables in the hosting provider's secret/environment settings.

7. Install and run:

   ```bash
   pip install -r requirements.txt
   python app.py
   ```

   Open http://127.0.0.1:5000. New registrations store the email/password in Supabase Auth; the display name is Auth user metadata and is also copied into `public.profiles`. The password is never written to the profile table. The app stores only the signed-in user's ID, name, and email in Flask's signed session cookie.

## Google Drive saves and Gemini scoring

1. In Google Cloud Console, select a project, enable the **Google Drive API**, and configure the OAuth consent screen. If the app is in Testing mode, add `sathryx@gmail.com` as a test user.
2. Create an OAuth client ID for a **Web application**. For local authorization add `http://127.0.0.1:5000/google/drive/callback`; for hosted authorization use `https://<your-domain>/google/drive/callback` and set the matching `GOOGLE_DRIVE_REDIRECT_URI`. Copy the client ID and secret into `.env` as `GOOGLE_DRIVE_CLIENT_ID` and `GOOGLE_DRIVE_CLIENT_SECRET`.
3. Create a Gemini API key in Google AI Studio and add it as `GEMINI_API_KEY` in `.env`. The Flask server sends the scene image to Gemini; the key is never included in browser code.
4. Authorize `sathryx@gmail.com` once using the site's `/google/drive/connect` OAuth setup endpoint in a trusted admin session, then copy the returned offline refresh token from `.google_drive_token.json` into the host's secret setting `GOOGLE_DRIVE_REFRESH_TOKEN`. Never commit or expose this token. The production app uses the server credential automatically, so visitors do not see a Drive connection control.
5. Arrange a scene and click **Save design & reveal score**. The editor exports a JPEG, uploads it to the `SATHRYX Christmas Cribs` Drive folder, evaluates it with Gemini, and saves private feedback with the score. A polished review shows category marks, strengths, and improvement suggestions. Each account can submit one Crib. **Download**, **Share**, and **WhatsApp** controls are available after a successful save. Mobile browsers can use the native share sheet for apps such as Instagram.

## Completion email notifications

Set `SMTP_HOST=smtp.gmail.com`, `SMTP_PORT=587`, `SMTP_USERNAME`, `SMTP_PASSWORD`, and `SMTP_FROM_EMAIL` as server secrets. For Gmail, use an app password from a Google account with two-step verification; do not use the account's normal password. `SUBMISSION_NOTIFY_EMAIL` defaults to `sathryx@gmail.com`. On successful Crib and Quiz completion the app emails the owner a score summary (the Crib notice includes its Drive link); after both are complete it sends a combined-score notice. Missing or unavailable SMTP settings are logged and do not undo a saved result. Email is sent by the server only; credentials never reach the browser.

The app gives each uploaded image **Anyone with the link – Viewer** access so the Drive link can be opened from social media. Do not use this flow for private designs. If the Google OAuth app remains in Testing mode, Google may expire its refresh token after seven days; see [Google's web-server OAuth guidance](https://developers.google.com/identity/protocols/oauth2/web-server). Google Drive stores the image files; Supabase stores the names, score details, and Drive links.

Gemini scores originality, Nativity knowledge, devotional theme, visual composition, and craft/detail, each out of 20. This is an AI-guided visual rubric, not a judgment of a creator's faith. The combined leaderboard averages Crib score (/100) with Quiz score scaled from /30 to /100; a public rank appears only after both activities have a valid score. The current signed-in user is highlighted.

## Data and SQL

Supabase Auth manages the credential records in its private `auth.users` schema. The optional `public.profiles` table contains only the user ID, display name, and creation time. RLS lets a signed-in user read or update only their own profile. Example administrative query:

```sql
select id, display_name, created_at
from public.profiles
order by created_at desc;
```

Do not query or write password data in `public.profiles`. Supabase's Auth user table is not exposed through the normal Data API; use Supabase Auth for sign-up and sign-in.

Christmas Crib image scores and Drive links are stored in `public.crib_submissions`. Quiz results, each submitted option and correctness, language, focus warning count, and disqualification status are stored in `public.quiz_attempts`. `public.leaderboard_entries` holds one combined row per account. Flask grades each choice against a server-side answer key and uses `SUPABASE_SECRET_KEY` after checking its signed-in application session; this elevated key bypasses RLS and must remain server-side. For an administrator quiz results query:

```sql
select display_name, language, total_score, correct_count, wrong_count,
       warning_count, status, answers, started_at, completed_at
from public.quiz_attempts
order by started_at desc;
```

For the Crib scores:

```sql
select display_name, total_score, scores, drive_url, created_at
from public.crib_submissions
order by created_at desc
limit 50;
```

## Switching from the old SQLite database

The app code no longer reads or creates `users.db`. Keep any existing `users.db` until you have confirmed that you no longer need its account records. Existing password hashes from SQLite cannot be pasted into this basic sign-up flow; ask existing users to create a new Supabase account or plan a separate account migration before removing the old file.

After Supabase is configured and you have verified registration, email confirmation (if enabled), login, logout, and the profile table, you can remove the local database from PowerShell in this project folder:

```powershell
Copy-Item .\users.db .\users.db.backup
Remove-Item -LiteralPath .\users.db
```

Delete the backup later only after you have verified it is no longer needed. `users.db` is ignored by Git.

## Included website behavior

- Desktop and mobile intro videos, selected by screen width.
- Desktop and mobile Christmas background images.
- Responsive styling and login/registration modal.
- Personalized `/dashboard` route for signed-in users; signed-out visitors stay on the home route.
- Responsive `/crib` editor with five supplied Nativity backgrounds, draggable characters, size/layer controls, effects, download, Google Drive sharing, Gemini feedback, and one submission per account.
- English/Tamil `/quiz` with server-graded questions, weighted scores, a 45-second timer, focus-change warnings, story breaks, learning review, and Supabase attempt records. Browser controls can count focus loss and discourage copying; they cannot reliably detect operating-system screenshots or external AI use, so the quiz is not a secure proctoring system.
- `/leaderboard` combines completed Crib and quiz scores, sorts by total out of 100, and highlights the signed-in user's row.
- The 2026 challenge schedule uses Asia/Kolkata time: Christmas Crib opens Dec 8, the Quiz opens Dec 13, entries close after Dec 23, results are verified Dec 24, and results publish Dec 25. Pages show a live days/hours/minutes/seconds countdown to Christmas. The server enforces the activity dates, including direct page and API requests.
- Signed-in participants can send a private Santa wish from the home page or dashboard; names and wishes are saved in `public.christmas_wishes` after the SQL migration is run.
- `/rewards` unlocks after both activities have valid scores. Participants can open and download a personalized certificate, a named SATHRYX symbol, a free AI creative tool kit ZIP, a Christmas image, and a bonus greeting pack, one gift at a time.
- SMTP owner notifications for Crib, Quiz, and combined competition completion.
- Responsive desktop/mobile Christmas backgrounds and a subtle snowflake pointer trail on the home, dashboard, and Crib pages.
- Flask endpoints for `/api/register`, `/api/login`, `/api/me`, and `/api/logout`.

## Before deployment

- Set a unique, random Flask `SECRET_KEY`; never deploy with the example fallback.
- Use HTTPS, `COOKIE_SECURE=true`, and a production WSGI server; keep Flask debug mode off.
- Configure the desired Supabase email-confirmation setting and production SMTP in Supabase.
- Add rate limiting and CSRF protection before public production use.

## Deploying this Flask app to Vercel

1. Push the project to a GitHub, GitLab, or Bitbucket repository, then import that repository from the Vercel dashboard. The root `app.py` exports the Flask `app`, so Vercel detects the Flask runtime; leave Build Command and Output Directory unset.
2. This project keeps Flask assets in `static/` for local development and mirrors them to `public/static/` for Vercel's static CDN. If you change or add CSS, JavaScript, images, or videos, sync the updated files before pushing:

   ```powershell
   Copy-Item -Path .\static\* -Destination .\public\static -Recurse -Force
   ```

3. In **Project → Settings → Environment Variables**, add the server values from `.env.example` for Production (and Preview if you need preview deployments): `SECRET_KEY`, `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY`, `COOKIE_SECURE=true`, `FLASK_DEBUG=false`, Gemini key/model, Google Drive OAuth ID/secret/refresh token/owner/redirect URI, and SMTP settings. Use Vercel's **Sensitive** option for secrets. Do not upload `.env` or `.google_drive_token.json` to Git.
4. Set `GOOGLE_DRIVE_REDIRECT_URI` to `https://<your-vercel-domain>/google/drive/callback`, add that URI in Google Cloud's OAuth client, and update Supabase **Authentication → URL Configuration** with the deployed Site URL and allowed redirect URL(s).
5. Deploy. Vercel's Python runtime supports Flask and detects the root `app.py`; `.python-version` selects Python 3.13. Use the generated HTTPS domain for cookie-secure sessions. See [Vercel's Flask deployment guide](https://vercel.com/kb/guide/ship-a-flask-app-on-vercel) for the current import and deployment flow.
6. After deployment, sign in using the configured Google Drive owner account and open `/api/drive/status`. Confirm `configured: true`, `connected: true`, and `credential_source: "vercel_environment"`. Then open `/api/drive/health` while signed in as that owner. A successful response confirms that the refresh token can be exchanged and the Drive API is reachable. The health endpoint does not expose credentials.
7. If `/api/drive/health` reports `invalid_grant`, create a fresh offline refresh token using the same OAuth client ID, client secret, owner Google account, and `drive.file` scope. Ensure the OAuth consent screen is Published/Production rather than Testing for long-term use; Google's OAuth documentation notes that refresh tokens for an external app left in Testing can expire after seven days. Update `GOOGLE_DRIVE_REFRESH_TOKEN` in Vercel and redeploy. If the error is `invalid_client`, verify the client ID and secret belong to the same OAuth client as the refresh token. If the error is `insufficientPermissions`, re-authorize with `https://www.googleapis.com/auth/drive.file`.

Vercel uses ephemeral function storage. This app now prioritizes `GOOGLE_DRIVE_REFRESH_TOKEN` from Vercel Environment Variables over any local token file. Do not rely on `.google_drive_token.json` or `users.db` surviving a deployment. Never commit `.env` or token files.

## Intro behavior

The two supplied videos are alternate aspect-ratio versions of the same Nativity scene: landscape for desktop and portrait for mobile. Both are silent.


## Public legal pages

The website includes public pages at `/privacy` and `/terms`. Before publishing the OAuth consent screen, review the Privacy Policy against the exact data practices and providers enabled in your deployment. The policy currently describes Supabase Auth and application records, Google Drive link-accessible Crib images, Gemini image evaluation, session cookies, leaderboard visibility, wishes, and the support contact. If your deployment changes any of these practices, update the policy before continuing to collect information.
