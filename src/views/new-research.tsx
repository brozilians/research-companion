"use client";

import { JobNote } from "@/components/claude";
import { Ext, Hero } from "@/components/ui";
import { useJob, useKept, useLibrary } from "@/lib/library";
import { scanOverdue } from "@/lib/model";
import { formatDate } from "@/lib/text";

const TABS = { new: "To review", added: "Added to library", dismissed: "Dismissed" } as const;

export function NewResearchView() {
  const { radar, profile, actions } = useLibrary();
  const [tab, setTab] = useKept<keyof typeof TABS>("radar-tab", "new");
  const job = useJob("scan");
  const all = [...radar.values()].sort((a, b) => b.found_at.localeCompare(a.found_at));
  const list = all.filter((x) => x.state === tab);
  const scan = () => actions.queue("scan");
  return (
    <>
      <Hero>
        <h1>New research</h1>
        <p>
          Claude searches the web for new papers on your focus and new work by the researchers you follow.{" "}
          {profile?.last_scan ? `Last scan: ${formatDate(profile.last_scan)}.` : "No scan yet."} You get a reminder here and on the field guide when the
          last scan is older than {profile?.scan_days ?? 7} days.
        </p>
        <button className="pri" disabled={job?.status === "waiting"} onClick={scan}>
          {job?.status === "waiting" ? "Scan requested" : "Ask for a scan"}
        </button>
      </Hero>
      <div className="wrap">
        {scanOverdue(profile) && !job ? (
          <div className="note" role="status">
            <b>Time for a scan.</b> Ask for one above, then open Claude and send the prompt.
          </div>
        ) : null}
        <JobNote job={job} running="Claude is scanning the web for new research." onRetry={scan} />
        <div className="tabs">
          {(Object.keys(TABS) as (keyof typeof TABS)[]).map((t) => (
            <button key={t} className={tab === t ? "sm on" : "sm"} aria-pressed={tab === t} onClick={() => setTab(t)}>
              {TABS[t]} · {all.filter((x) => x.state === t).length}
            </button>
          ))}
        </div>
        <div className="list">
          {list.map((x) => (
            <div className="item" key={x.id}>
              <div>
                <span className="t">
                  <Ext href={x.url}>{x.title}</Ext>
                </span>
                <div className="mute small">{[x.authors, x.year, x.venue, x.date, `found ${formatDate(x.found_at)}`].filter(Boolean).join(" · ")}</div>
                <p className="small" style={{ margin: "6px 0 0" }}>
                  {x.why}
                </p>
              </div>
              <div className="side">
                {x.state === "new" ? (
                  <>
                    <button className="sm pri" onClick={() => actions.addFromRadar(x)}>
                      Add and read
                    </button>
                    <button className="sm ghost" onClick={() => actions.setRadarState(x.id, "dismissed")}>
                      Dismiss
                    </button>
                  </>
                ) : x.state === "dismissed" ? (
                  <button className="sm ghost" onClick={() => actions.setRadarState(x.id, "new")}>
                    Restore
                  </button>
                ) : null}
              </div>
            </div>
          ))}
          {list.length ? null : <p className="mute">Nothing here.</p>}
        </div>
      </div>
    </>
  );
}
