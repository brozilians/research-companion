"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { useLibrary } from "@/lib/library";
import { areaName, type ProfileRow } from "@/lib/model";

/** Goes to another area. A page about one item belongs to the old area, so its list opens instead. */
export function useOpenArea() {
  const { actions } = useLibrary();
  const path = usePathname();
  const router = useRouter();
  return (id: string, to = path.split("/").length > 2 ? `/${path.split("/")[1]}` : "") => {
    actions.chooseArea(id);
    if (to && to !== path) router.push(to);
  };
}

/** The menu at the top that says which area is on the screen, and changes it. */
export function AreaMenu() {
  const { areas, profile } = useLibrary();
  const open = useOpenArea();
  if (!profile) return null;
  const listed = areas.filter((a) => !a.archived_at || a.id === profile.id);
  return (
    <div className="area">
      <select aria-label="Research area" value={profile.id} onChange={(e) => open(e.target.value)}>
        {listed.map((a) => (
          <option key={a.id} value={a.id}>
            {areaName(a)}
            {a.archived_at ? " (archived)" : ""}
          </option>
        ))}
      </select>
      <Link href="/areas">Areas</Link>
    </div>
  );
}

const linksOf = (everything: ReturnType<typeof useLibrary>["everything"], type: "paper" | "researcher", id: string) =>
  type === "paper" ? everything.paperLinks.filter((l) => l.paper_id === id) : everything.researcherLinks.filter((l) => l.researcher_id === id);

/** On the page of a paper or researcher: the areas it is in. Hidden while the user has one area. */
export function InAreas({ type, id }: { type: "paper" | "researcher"; id: string }) {
  const { areas, everything, actions } = useLibrary();
  const [busy, setBusy] = useState("");
  const links = linksOf(everything, type, id);
  const listed = areas.filter((a) => !a.archived_at || links.some((l) => l.area_id === a.id));
  if (areas.length < 2 || !links.length) return null;
  return (
    <section className="sec">
      <h3>Research areas</h3>
      {listed.map((a) => {
        const on = links.some((l) => l.area_id === a.id);
        return (
          <label key={a.id} className="row" style={{ fontWeight: 500, flexWrap: "nowrap", minHeight: 36, margin: 0 }}>
            <input
              type="checkbox"
              style={{ width: "auto" }}
              checked={on}
              disabled={busy === a.id || (on && links.length === 1)}
              onChange={async () => {
                setBusy(a.id);
                await actions.setInArea(type, id, a.id, !on);
                setBusy("");
              }}
            />
            <span style={{ overflowWrap: "anywhere" }}>{areaName(a)}</span>
          </label>
        );
      })}
      <p className="mute small">
        {type === "paper" ? "The summary is shared, so the paper is read only once." : "The profile is shared, so it is written only once."} In a new area, Claude only
        adds why it matters there.
      </p>
    </section>
  );
}

/** Shown when the address leads to something that is only in other areas. */
export function InOtherArea({ type, id, title }: { type: "paper" | "researcher"; id: string; title: string }) {
  const { everything, profile, areas, actions } = useLibrary();
  const links = linksOf(everything, type, id);
  return <OtherArea title={title} here={profile} its={areas.filter((a) => links.some((l) => l.area_id === a.id))} onAdd={() => actions.setInArea(type, id, profile!.id, true)} />;
}

export function OtherArea({ title, here, its, onAdd }: { title: string; here: ProfileRow | null; its: ProfileRow[]; onAdd?: () => void }) {
  const { actions } = useLibrary();
  return (
    <div className="wrap read">
      <h1 style={{ marginTop: 30 }}>{title}</h1>
      <p>
        This is not in the area “{areaName(here)}”. It is in {its.map((a) => `“${areaName(a)}”`).join(" and ")}.
      </p>
      <div className="row">
        {its.map((a) => (
          <button key={a.id} className="pri" onClick={() => actions.chooseArea(a.id)}>
            Go to {areaName(a)}
          </button>
        ))}
        {onAdd ? <button onClick={onAdd}>Also use it here</button> : null}
      </div>
    </div>
  );
}
