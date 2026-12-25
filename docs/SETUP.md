# Put it online

Everything here was tested on a local copy. These steps put the same app on Supabase and Vercel. Menus on those sites change, so names may differ a little.

Free plans are enough. Vercel's free plan is for non-commercial use only. A free Supabase project pauses after about a week without use: the site then shows a message, and you start the project again in the Supabase dashboard. Nothing is lost.

Never paste a password or secret key into a chat, or into a file in this repository.

## 1. Supabase

1. Create a project. Choose an **EU region**, such as Frankfurt. The region cannot be changed later. Keep the database password in a password manager.
2. On your computer, in this folder:

   ```sh
   npm install
   npx supabase login
   npx supabase link      # choose the project
   npx supabase db push   # creates the tables and their protection
   ```

   If the tables were already created another way, `db push` would try to create them again. Run `npx supabase migration list` first. For each number that is only in the "remote" column, run `npx supabase migration repair --status reverted <number>`. For each number that is only in the "local" column and already in use, run `npx supabase migration repair --status applied <number>`. Repair only changes the list, not the tables. Then `db push` adds just what is new.

   Do not use `supabase config push`. The settings file in this repository is for local tests.
3. Under **Project settings, API keys**, copy the project address and the **publishable** key for step 2. The app does not need the secret key. Leave it where it is.

## 2. Vercel

1. Import this GitHub repository as a new project.
2. Add three environment variables:

   | Name | Value |
   | --- | --- |
   | `NEXT_PUBLIC_SUPABASE_URL` | the project address, `https://….supabase.co` |
   | `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | the publishable key |
   | `NEXT_PUBLIC_SITE_URL` | the site's own address, `https://…`, with no slash at the end |

3. Deploy. If you change `NEXT_PUBLIC_SITE_URL` later, for example for your own domain, deploy again.
4. Leave Vercel's protection for the live site off, or Claude cannot reach the connector.

## 3. Back in Supabase, under Authentication

1. **URL configuration:** set the site URL to the same address as `NEXT_PUBLIC_SITE_URL`.
2. **Sign-in with email:** on, with email confirmation on, and passwords of at least 8 characters.
3. **Email templates:** paste `supabase/templates/confirmation.html` into "Confirm signup" and `supabase/templates/recovery.html` into "Reset password". Without this, the links in the emails do not work.
4. **Sending email:** Supabase's built-in email is only for trying things out. It sends very few messages, and only to people in your Supabase team. Before anyone else signs up, connect an email service (SMTP).
5. **OAuth server:** switch it on, set the authorization path to `/oauth/consent`, and allow dynamic client registration. This lets Claude connect. The consent page only accepts Claude and programs on the user's own computer. Supabase labelled this feature beta, so check its current status.

## 4. Connect Claude

1. Sign up on your site and open **Connect Claude**. It shows the address to copy, which ends in `/mcp`.
2. In Claude on the web: settings, Connectors, add a custom connector, paste the address, then Connect and Allow.
3. Switch on web search in Claude.
4. On the site, add a paper and choose **Add and read**. Paste the prompt in Claude. The page updates when Claude has saved the summary.

The connector then also works in Claude on your phone.

## 5. Check these once it is online

- [ ] A new account can be made, and the email link opens your site
- [ ] Claude connects, on the web and then on a phone
- [ ] A long PDF is read to the last part and marked "Full text read"
- [ ] A paywalled paper is marked "abstract only"
- [ ] The open page updates without a reload

## Before other people use it

Still to come in later phases: invite list, export of everything, account deletion, privacy notice and terms.
