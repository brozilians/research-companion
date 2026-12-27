import type { Metadata } from "next";
import Link from "next/link";
import { PlainPage } from "@/components/plain-page";
import { APP_NAME } from "@/lib/app-name";

export const metadata: Metadata = { title: "Privacy notice (draft)" };

export default function Page() {
  return (
    <PlainPage wide>
      <h1>Privacy notice</h1>
      <div className="warn" role="note">
        <b>Draft.</b> This text describes how the site works today. The owner still has to complete it and have it checked by a legal expert. Parts in
        [square brackets] are missing.
      </div>
      <div className="read">
        <h2>Who is responsible</h2>
        <p>[Name and address of the owner of {APP_NAME}, and an email address for questions about privacy]</p>

        <h2>What is kept</h2>
        <ul>
          <li>Your email address, and your password in a scrambled form that nobody can read. If you sign in with Google: your name, email address and picture address from Google, and no password.</li>
          <li>Your library: research areas and their focus, field guide, theories, papers, summaries, people you follow, new research, notes, questions and jobs.</li>
          <li>The text of papers you upload. The PDF file itself stays on your computer.</li>
          <li>Technical records needed to run the site, such as sign-in times and how many requests your connected Claude makes.</li>
        </ul>

        <h2>Why</h2>
        <p>Only to give you your library. Your data is not sold, not used for advertising and not shared with other users. [Legal basis]</p>

        <h2>Who can see it</h2>
        <p>
          Other users cannot see your library. The database itself enforces this. The owner of the site has technical access to the database, as with any
          hosted service. [Who has this access, and when it is used]
        </p>

        <h2>Companies involved</h2>
        <ul>
          <li>Supabase keeps the accounts and the library. The database is in Frankfurt, in the European Union.</li>
          <li>Vercel runs the website.</li>
          <li>Google confirms who you are, if you choose to sign in with Google. It does not receive your library.</li>
          <li>[The service that sends the emails]</li>
        </ul>
        <p>[Agreements with these companies, and any transfer of data outside the European Union]</p>

        <h2>Claude</h2>
        <p>
          The site does not send your library to an AI service by itself. If you connect your own Claude account, Claude can read your library and save
          work in it when you ask. What Claude reads is then handled by Anthropic under your own agreement with them. You can remove the connector in
          Claude’s settings at any time.
        </p>
        <p>
          If you let the site start Claude, it keeps the key of one task in your Claude account. The key is encrypted. When you ask for work, the site
          sends Anthropic only the signal to start that task, not your library. Turn this off on the setup page to delete the key.
        </p>

        <h2>How long</h2>
        <ul>
          <li>Uploaded paper text: until Claude has read it, or at most 7 days, plus up to an hour for the clean-up.</li>
          <li>Everything else: until you delete it or delete your account.</li>
          <li>[How long backups and technical records are kept]</li>
        </ul>

        <h2>Your choices</h2>
        <p>
          On the Account page you can download everything and delete your account. Deleting removes your library at once. [Other rights under data protection
          law, how to use them, and where to complain]
        </p>

        <h2>Information about other people</h2>
        <p>
          Your library can hold information about researchers you follow, taken from public sources about their work. Keep your own notes about people
          factual and professional.
        </p>

        <h2>Cookies</h2>
        <p>The site only uses the cookies that keep you signed in.</p>

        <p className="small mute">[Date of this version]</p>
        <p>
          <Link href="/">Back to the site</Link>
        </p>
      </div>
    </PlainPage>
  );
}
