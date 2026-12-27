"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { useOpenArea } from "@/components/areas";
import { FocusFields } from "@/components/focus-fields";
import { Hero, plural } from "@/components/ui";
import { download } from "@/lib/download";
import { useLibrary } from "@/lib/library";
import { areaName, papersInArea, researchersInArea, type ProfileRow } from "@/lib/model";
import { norm } from "@/lib/text";

export function AreasView() {
  const { areas, profile } = useLibrary();
  const router = useRouter();
  const [adding, setAdding] = useState(false);
  const active = areas.filter((a) => !a.archived_at);
  const archived = areas.filter((a) => a.archived_at);
  return (
    <>
      <Hero>
        <h1>Research areas</h1>
        <p>
          Each area has its own focus, field guide, theories, new research, notes and questions. Papers and researchers can be in several areas. The menu at
          the top changes the area you see.
        </p>
        {adding ? null : (
          <button className="pri" onClick={() => setAdding(true)}>
            New area
          </button>
        )}
      </Hero>
      <div className="wrap read" style={{ maxWidth: 860 }}>
        {adding ? (
          <section>
            <h2>New area</h2>
            <FocusFields area={null} button="Create area" onSaved={() => router.push("/guide")} />
            <button className="sm ghost" onClick={() => setAdding(false)}>
              Cancel
            </button>
          </section>
        ) : null}
        <div style={{ marginTop: 20 }}>
          {active.map((a) => (
            <AreaCard key={a.id} area={a} here={a.id === profile?.id} canArchive={active.length > 1} />
          ))}
        </div>
        {areas.length ? null : <p className="mute">No area yet.</p>}
        {archived.length ? (
          <>
            <h2>Archived</h2>
            {archived.map((a) => (
              <AreaCard key={a.id} area={a} here={a.id === profile?.id} canArchive />
            ))}
          </>
        ) : null}
      </div>
    </>
  );
}

/** What is in an area, and which papers and people are in no other area. */
function useContents(area: ProfileRow) {
  const { everything: all } = useLibrary();
  const mine = <T extends { area_id: string }>(rows: Iterable<T>) => [...rows].filter((x) => x.area_id === area.id);
  const papers = mine(all.paperLinks);
  const people = mine(all.researcherLinks);
  return {
    papers: papers.length,
    people: people.length,
    onlyPapers: papers.filter((l) => !all.paperLinks.some((x) => x.paper_id === l.paper_id && x.area_id !== area.id)).length,
    onlyPeople: people.filter((l) => !all.researcherLinks.some((x) => x.researcher_id === l.researcher_id && x.area_id !== area.id)).length,
    theories: mine(all.theories.values()).length,
    notes: mine(all.notes.values()).length,
    radar: mine(all.radar_items.values()).length,
    /** Everything in the area, for the download. */
    file: () => ({
      about: "One research area from your library.",
      exported_at: new Date().toISOString(),
      area,
      guides: mine(all.guides.values()),
      theories: mine(all.theories.values()),
      papers: papersInArea(all.papers.values(), all.paperLinks, area.id),
      researchers: researchersInArea(all.researchers.values(), all.researcherLinks, area.id),
      new_research: mine(all.radar_items.values()),
      notes: mine(all.notes.values()),
    }),
  };
}

function AreaCard({ area, here, canArchive }: { area: ProfileRow; here: boolean; canArchive: boolean }) {
  const { actions } = useLibrary();
  const open = useOpenArea();
  const [panel, setPanel] = useState<"" | "edit" | "delete">("");
  const c = useContents(area);
  const name = areaName(area);
  const toggle = (p: "edit" | "delete") => setPanel(panel === p ? "" : p);
  return (
    <section className="card" style={{ marginBottom: 14 }} aria-label={name}>
      <h3 style={{ overflowWrap: "anywhere" }}>{name}</h3>
      {area.summary ? <p className="small">{area.summary.length > 220 ? `${area.summary.slice(0, 220)}…` : area.summary}</p> : null}
      <p className="mute small">
        {here ? "You are here · " : ""}
        {plural(c.papers, "paper")} · {c.theories === 1 ? "1 theory" : `${c.theories} theories`} · {plural(c.people, "researcher")} · {plural(c.notes, "note")}
      </p>
      <div className="row">
        <button className="sm pri" onClick={() => open(area.id, "/guide")}>
          Open
        </button>
        <button className="sm" aria-expanded={panel === "edit"} onClick={() => toggle("edit")}>
          Edit
        </button>
        {area.archived_at ? (
          <button className="sm" onClick={() => actions.archiveArea(area.id, false)}>
            Bring back
          </button>
        ) : canArchive ? (
          <button className="sm" onClick={() => actions.archiveArea(area.id, true)}>
            Archive
          </button>
        ) : null}
        <button className="sm ghost" aria-expanded={panel === "delete"} onClick={() => toggle("delete")}>
          Delete
        </button>
      </div>
      {panel === "edit" ? (
        <FocusFields
          area={area}
          button="Save changes"
          onSaved={() => {
            setPanel("");
            actions.say("Area saved. Refresh its field guide if the focus changed.");
          }}
        />
      ) : null}
      {panel === "delete" ? <DeleteArea area={area} contents={c} /> : null}
    </section>
  );
}

function DeleteArea({ area, contents: c }: { area: ProfileRow; contents: ReturnType<typeof useContents> }) {
  const { actions } = useLibrary();
  const [typed, setTyped] = useState("");
  const [busy, setBusy] = useState(false);
  const name = areaName(area);
  const stay = [
    c.papers - c.onlyPapers ? plural(c.papers - c.onlyPapers, "paper") : "",
    c.people - c.onlyPeople ? plural(c.people - c.onlyPeople, "researcher") : "",
  ].filter(Boolean);
  return (
    <form
      className="warn"
      style={{ marginTop: 14 }}
      onSubmit={async (e) => {
        e.preventDefault();
        if (norm(typed) !== norm(name)) return;
        setBusy(true);
        if (await actions.deleteArea(area.id)) actions.say(`“${name}” was deleted.`);
        else setBusy(false);
      }}
    >
      <b>This deletes the area for good. It cannot be undone.</b>
      <p className="small">
        Deleted: its focus, field guide, {c.theories === 1 ? "1 theory" : `${c.theories} theories`}, {plural(c.radar, "new research item")}, {plural(c.notes, "note")}, its waiting jobs,{" "}
        {plural(c.onlyPapers, "paper")} and {plural(c.onlyPeople, "researcher")} that are only in this area.
      </p>
      {stay.length ? <p className="small">Kept, because they are also in another area: {stay.join(" and ")}.</p> : null}
      <div className="row">
        <button type="button" className="sm" onClick={() => download(c.file(), `research-area-${norm(name).replace(/ /g, "-").slice(0, 60) || "area"}`)}>
          Download this area first
        </button>
      </div>
      <label htmlFor="d_name">
        To delete it, type its name: <span style={{ fontWeight: 400 }}>{name}</span>
      </label>
      <input id="d_name" autoComplete="off" value={typed} onChange={(e) => setTyped(e.target.value)} />
      <div className="row" style={{ marginTop: 10 }}>
        <button className="pri sm" type="submit" disabled={busy || norm(typed) !== norm(name)}>
          {busy ? "Deleting…" : "Delete this area for good"}
        </button>
      </div>
    </form>
  );
}
