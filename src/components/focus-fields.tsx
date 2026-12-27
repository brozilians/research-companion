"use client";

import { useState } from "react";
import { useLibrary, type Focus } from "@/lib/library";
import type { ProfileRow } from "@/lib/model";

const lines = (s: string) => s.split("\n").map((x) => x.trim()).filter(Boolean);

/** The form that describes one research area. Without an area it makes a new one. */
export function FocusFields({ area, button = "Save focus", onSaved }: { area: ProfileRow | null; button?: string; onSaved: (area: ProfileRow) => void }) {
  const { actions } = useLibrary();
  const [busy, setBusy] = useState(false);
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        const form = new FormData(e.currentTarget);
        const get = (name: string) => String(form.get(name) ?? "").trim();
        const focus: Focus = {
          name: get("name"),
          summary: get("summary"),
          areas: lines(get("areas")),
          questions: lines(get("questions")),
          keywords: get("keywords").split(",").map((x) => x.trim()).filter(Boolean),
          exclude: get("exclude"),
          scan_days: Math.max(1, Math.min(90, Math.round(Number(get("scan_days"))) || 7)),
        };
        setBusy(true);
        const saved = await actions.saveFocus(focus, area?.id);
        setBusy(false);
        if (saved) onSaved(saved);
      }}
    >
      <label htmlFor="f_name">Field or project name</label>
      <input id="f_name" name="name" required maxLength={300} pattern=".*\S.*" title="Type a name" placeholder="e.g. Coastal erosion and housing policy" defaultValue={area?.name} />
      <label htmlFor="f_sum">What you study, in a few sentences</label>
      <textarea
        id="f_sum"
        name="summary"
        required
        maxLength={10000}
        placeholder="Your topic, the setting or material you study, and what you want to find out"
        defaultValue={area?.summary}
      />
      <label htmlFor="f_areas">
        Topics you want to master <small>one per line</small>
      </label>
      <textarea id="f_areas" name="areas" maxLength={15000} defaultValue={area?.areas.join("\n")} />
      <label htmlFor="f_q">
        Research questions <small>one per line</small>
      </label>
      <textarea id="f_q" name="questions" maxLength={15000} defaultValue={area?.questions.join("\n")} />
      <label htmlFor="f_kw">
        Search keywords <small>comma separated</small>
      </label>
      <input id="f_kw" name="keywords" maxLength={15000} defaultValue={area?.keywords.join(", ")} />
      <label htmlFor="f_ex">
        Out of scope <small>subjects Claude should leave out</small>
      </label>
      <input id="f_ex" name="exclude" maxLength={5000} defaultValue={area?.exclude} />
      <label htmlFor="f_days">
        Remind me to scan for new research every <small>days</small>
      </label>
      <input id="f_days" name="scan_days" type="number" min={1} max={90} defaultValue={area?.scan_days ?? 7} />
      <div className="row" style={{ margin: "14px 0" }}>
        <button className="pri" type="submit" disabled={busy}>
          {button}
        </button>
      </div>
    </form>
  );
}
