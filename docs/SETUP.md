# Put it online

Everything here was tested on a local copy. These steps put the same app on Supabase and Vercel. Menus on those sites change, so names may differ a little.

Free plans are enough. Vercel's free plan is for non-commercial use only. A free Supabase project pauses after about a week without use: the site then shows a message, and you start the project again in the Supabase dashboard. Nothing is lost.

Never paste a password or secret key into a chat, or into a file in this repository.

## 1. Supabase: already done

The project exists, in Frankfurt (EU), and its tables were created. **Skip this step, and do not run `supabase db push`:** the list of updates in that project uses other numbers than the files here, so it would try to create the tables again.

You only need two values from the dashboard, under **Project settings, API keys**: the project address and the **publishable** key. The app does not need the secret key. Leave it where it is.

New files in `supabase/migrations` have to be applied to the project, in order, before the matching version of the site goes online. The site needs all files up to `20261226000002_delete_account_with_google.sql`.

<details>
<summary>For a developer: a new project, or repairing the list</summary>

For a new project: create it in an EU region (this cannot be changed later), then run `npx supabase login`, `npx supabase link` and `npx supabase db push`.

To use `db push` with the existing project, first run `npx supabase migration list`. For each number that is only in the "remote" column, run `npx supabase migration repair --status reverted <number>`. For each number that is only in the "local" column and already in use, run `npx supabase migration repair --status applied <number>`. This changes the list, not the tables.

Do not use `supabase config push`. The settings file in this repository is for local tests.

</details>

## 2. Vercel

1. Import this GitHub repository as a new project.
2. Add these environment variables:

   | Name | Value |
   | --- | --- |
   | `NEXT_PUBLIC_SUPABASE_URL` | the project address, `https://….supabase.co` |
   | `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | the publishable key |
   | `NEXT_PUBLIC_SITE_URL` | the site's own address, `https://…`, with no slash at the end |
   | `CLAUDE_TASK_SECRET` | optional: lets users start Claude from the site. Make it with `openssl rand -base64 32`, enter it only in Vercel and mark it as sensitive. If it changes, users have to save their key again. |

3. Deploy. If you change `NEXT_PUBLIC_SITE_URL` later, for example for your own domain, deploy again.
4. Leave Vercel's protection for the live site off, or Claude cannot reach the connector.

## 3. Back in Supabase, under Authentication

1. **URL configuration:** set the site URL to the same address as `NEXT_PUBLIC_SITE_URL`.
2. **Sign-in with email:** on, with email confirmation on, and passwords of at least 8 characters.
3. **Email templates:** nothing to do. The site works with Supabase's standard emails. Once you have your own email service, you may paste in `supabase/templates/confirmation.html` ("Confirm signup") and `recovery.html` ("Reset password"): those links also sign in on a different browser or device.
4. **Sign in with Google** (recommended, needs no email service): in the Google Cloud console, create a project, set up the Google Auth Platform (audience: external, scopes: only email, profile and openid) and publish the app. Create an OAuth client of the type "Web application" with the return address `https://<project>.supabase.co/auth/v1/callback`. In Supabase, open Authentication, Sign In / Providers, Google, switch it on and enter the client ID and secret there, and nowhere else. The button appears on the site within a minute.
5. **Sending email:** Supabase's built-in email is only for trying things out. It sends very few messages, and only to people in your Supabase team. Before anyone else signs up with a password, connect an email service (SMTP).
6. **OAuth server:** switch it on, set the authorization path to `/oauth/consent`, and allow dynamic client registration. This lets Claude connect. The consent page only accepts Claude and programs on the user's own computer. Supabase labelled this feature beta, so check its current status.

## 4. Connect Claude

1. Sign up on your site and open **Setup** at the top. The page explains every step, also how to start Claude from the site.
2. In Claude on the web: settings, Connectors, add a custom connector, paste the address, then Connect and Allow.
3. Switch on web search in Claude.
4. On the site, add a paper and choose **Add and read**. Choose **Open in Claude** and send the prompt. The page updates when Claude has saved the summary.

The connector then also works in Claude on your phone.

## 5. Check these once it is online

- [ ] A new account can be made, and the email link opens your site
- [ ] Claude connects, on the web and then on a phone
- [ ] A long PDF is read to the last part and marked "Full text read"
- [ ] A paywalled paper is marked "abstract only"
- [ ] The open page updates without a reload

## Before other people use it

- [ ] Switch on Google sign-in (part 3, step 4), or connect an email service (part 3, step 5)
- [ ] Complete the draft privacy notice at `/privacy`: fill in the parts in [brackets], have it checked by a legal expert, then remove the draft warning
- [ ] Try "Download my data" and "Delete my account" once with a test account
