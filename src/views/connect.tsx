"use client";

import { PromptToCopy } from "@/components/claude";
import { CopyButton, Hero } from "@/components/ui";
import { APP_NAME } from "@/lib/app-name";
import { siteUrl } from "@/lib/env";
import { EVERYTHING_PROMPT } from "@/lib/jobs";

export function ConnectView() {
  const address = `${siteUrl()}/mcp`;
  return (
    <>
      <Hero>
        <h1>Connect Claude</h1>
        <p>Your own Claude does the reading and writing. You connect it once, and it works on the web, on a computer and on your phone.</p>
      </Hero>
      <div className="wrap read">
        <ol className="steps">
          <li>
            Copy the address of your library:
            <p style={{ margin: "8px 0" }}>
              <code>{address}</code> <CopyButton text={address}>Copy address</CopyButton>
            </p>
          </li>
          <li>In Claude on the web, open the settings, go to Connectors and add a custom connector.</li>
          <li>
            Name it “{APP_NAME}”, paste the address and add it. Then choose Connect.
          </li>
          <li>Sign in here if you are asked, check what Claude may do, and allow it.</li>
          <li>Switch on web search in Claude. It needs it to find papers, profiles and new research.</li>
        </ol>
        <h2>Then use it like this</h2>
        <p>Ask for work on any page here, such as reading a paper. Choose Open in Claude, then send the prompt that is already typed there. This one does everything that is waiting:</p>
        <PromptToCopy prompt={EVERYTHING_PROMPT} help={false} />
        <div className="note small">
          Claude can read your library and add to it. It cannot delete anything. The work counts towards your own Claude usage. You can remove the
          connector in Claude’s settings at any time. This site works with Claude, but it is not made or endorsed by Anthropic.
        </div>
      </div>
    </>
  );
}
