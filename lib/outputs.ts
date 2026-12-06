/**
 * What agents make. Every output is a real, editable thing (not a comment
 * thread about a thing): you can change it directly, and each change is a
 * version you can go back to. The kinds below cover what agents produce today;
 * new kinds add a case here and an editor in components/outputs.
 */
export type OutputKind = "doc" | "sheet" | "image" | "email" | "checklist" | "file" | "link";

/** `source` is where the original lives, when an agent made it somewhere else too. */
type Source = { source?: string };

export type OutputContent =
  | ({ kind: "doc"; html: string } & Source)
  | ({ kind: "sheet"; columns: string[]; rows: string[][] } & Source)
  | ({ kind: "image"; src: string; alt: string; caption: string } & Source)
  | ({ kind: "email"; to: string; subject: string; body: string } & Source)
  | ({ kind: "checklist"; items: { id: string; text: string; done: boolean }[] } & Source)
  | ({ kind: "file"; name: string; size: string; url?: string } & Source)
  /** Work that lives somewhere else and came in as a link with nothing else. */
  | { kind: "link"; url: string; host?: string; source?: undefined };

export type OutputVersion = { id: string; by: string; agent: boolean; time: string; note: string; content: OutputContent; authorId?: string; avatarVersion?: string; /** ISO time, for ordering. */ at?: string };

/** `versions[0]` is always the current content. */
export type Output = { id: string; title: string; versions: OutputVersion[] };

export const OUTPUT_KINDS: { kind: OutputKind; label: string; hint: string }[] = [
  { kind: "doc", label: "Document", hint: "Copy, briefs, reports, plans" },
  { kind: "sheet", label: "Sheet", hint: "Tables, comparisons, budgets" },
  { kind: "image", label: "Image", hint: "Mockups, social posts, diagrams" },
  { kind: "email", label: "Email", hint: "Drafts that wait for approval to send" },
  { kind: "checklist", label: "Checklist", hint: "Steps, setups, QA passes" },
  { kind: "file", label: "File", hint: "Exports and anything else" },
];

function svg(body: string) {
  return `data:image/svg+xml;utf8,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 450">${body}</svg>`)}`;
}

const HERO_IMAGE = svg(
  `<rect width="800" height="450" fill="#FBF6F2"/>
   <rect x="60" y="60" width="300" height="26" rx="13" fill="#141414"/>
   <rect x="60" y="100" width="230" height="26" rx="13" fill="#141414"/>
   <rect x="60" y="150" width="260" height="12" rx="6" fill="#D9D4CF"/>
   <rect x="60" y="172" width="210" height="12" rx="6" fill="#D9D4CF"/>
   <rect x="60" y="214" width="140" height="40" rx="10" fill="#E8692A"/>
   <rect x="430" y="60" width="310" height="330" rx="22" fill="#F3E3D7"/>
   <circle cx="585" cy="190" r="78" fill="#E8692A" opacity=".85"/>
   <rect x="480" y="300" width="210" height="14" rx="7" fill="#E9CDB8"/>
   <rect x="510" y="326" width="150" height="14" rx="7" fill="#E9CDB8"/>`,
);

const v = (by: string, agent: boolean, time: string, note: string, content: OutputContent): OutputVersion => ({
  id: `${by}-${time}-${note}`.replace(/\W+/g, "-"),
  by,
  agent,
  time,
  note,
  content,
});

export function seedOutputs(projectId: string): Record<string, Output[]> {
  if (projectId !== "website-relaunch") return {};
  return {
    t21: [
      {
        id: "o-copy",
        title: "Pricing page copy",
        versions: [
          v("Writer agent", true, "10:05", "Shortened the headline to 5 words", {
            kind: "doc",
            html: "<h2>Simple pricing. No surprises.</h2><p>Pick a plan that fits your team today and change it whenever you want. Every plan includes unlimited projects.</p><p><strong>Starter</strong> for trying things out. <strong>Team</strong> for growing teams. <strong>Business</strong> for larger companies.</p><h3>Questions</h3><ul><li><p>Can I change plans later? Yes, any time.</p></li><li><p>Is there a free trial? Every paid plan starts with 14 days free.</p></li></ul>",
          }),
          v("Writer agent", true, "9:20", "First draft", {
            kind: "doc",
            html: "<h2>Pricing that grows with your team, wherever you are headed next</h2><p>Pick a plan that fits your team today and change it whenever you want.</p>",
          }),
        ],
      },
    ],
    t19: [
      {
        id: "o-scan",
        title: "Competitor pricing",
        versions: [
          v("Research agent", true, "11:02", "Added 3 of 5 sites", {
            kind: "sheet",
            columns: ["Company", "Cheapest plan", "Free trial", "Tiers", "Notes"],
            rows: [
              ["Northwind", "[PRICE]", "14 days", "3", "Monthly/yearly toggle"],
              ["Fabrikam", "[PRICE]", "None", "2 + sales", "Hides enterprise price"],
              ["Contoso", "[PRICE]", "30 days", "Usage slider", "Per-seat after 10"],
            ],
          }),
        ],
      },
    ],
    t22: [
      {
        id: "o-email",
        title: "Launch email",
        versions: [
          v("Writer agent", true, "Yesterday", "Draft for review", {
            kind: "email",
            to: "Newsletter list (4,210)",
            subject: "Our new website is live",
            body: "Hi there,\n\nWe rebuilt our website from the ground up so it's faster to find what you need, and pricing is finally simple.\n\nTake a look and tell us what you think.\n\nThe Squircle team",
          }),
        ],
      },
    ],
    t18: [
      {
        id: "o-analytics",
        title: "Analytics setup",
        versions: [
          v("Ops agent", true, "Today", "Plan, waiting for access", {
            kind: "checklist",
            items: [
              { id: "a", text: "Get read and edit access to Google Analytics", done: false },
              { id: "b", text: "Create a property for the new site", done: false },
              { id: "c", text: "Add the tag to every page", done: false },
              { id: "d", text: "Set up sign-up and pricing-click events", done: false },
              { id: "e", text: "Share a weekly report in chat", done: false },
            ],
          }),
        ],
      },
    ],
    t12: [
      {
        id: "o-hero",
        title: "Homepage hero",
        versions: [
          v("Designer agent", true, "Nov 10", "Hero image for the homepage", {
            kind: "image",
            src: HERO_IMAGE,
            alt: "Homepage hero: headline on the left, warm orange shape on the right",
            caption: "Hero for the new homepage. Warm, one accent, lots of space.",
          }),
        ],
      },
    ],
  };
}

export function outputSummary(c: OutputContent): string {
  switch (c.kind) {
    case "doc":
      return `${c.html.replace(/<[^>]+>/g, " ").split(/\s+/).filter(Boolean).length} words`;
    case "sheet":
      return `${c.rows.length} rows · ${c.columns.length} columns`;
    case "image":
      return "Image";
    case "email":
      return `To ${c.to}`;
    case "checklist":
      return `${c.items.filter((i) => i.done).length} of ${c.items.length} done`;
    case "file":
      return c.size;
    case "link":
      return linkInfo(c.url).place;
  }
}

/** What a link points at, in words, and whether the team can usually open it. */
export function linkInfo(url: string): { place: string; host: string; privateHint?: string } {
  let host = "";
  let path = "";
  try {
    const u = new URL(url);
    host = u.hostname.replace(/^www\./, "");
    path = u.pathname;
  } catch {
    return { place: "Link", host: url };
  }
  if (host === "claude.ai" || host.endsWith(".claude.ai")) {
    const shared = path.startsWith("/public/");
    return {
      place: "Claude artifact",
      host,
      privateHint: shared ? undefined : "Only people with access to this Claude conversation can open it. Ask the agent to hand in the content too, so it shows here.",
    };
  }
  if (host === "docs.google.com") {
    if (path.startsWith("/spreadsheets")) return { place: "Google Sheet", host };
    if (path.startsWith("/document")) return { place: "Google Doc", host };
    if (path.startsWith("/presentation")) return { place: "Google Slides", host };
  }
  if (host === "drive.google.com") return { place: "Google Drive", host };
  if (host === "github.com") return { place: path.includes("/pull/") ? "Pull request" : "GitHub", host };
  if (host.endsWith("figma.com")) return { place: "Figma", host };
  if (host.endsWith("notion.so") || host.endsWith("notion.site")) return { place: "Notion", host };
  if (host.endsWith("chatgpt.com")) return { place: "ChatGPT", host };
  return { place: host, host };
}

/**
 * Older agent work came in as a document holding only a link (or ending in
 * one). Show it the way it's saved now: a link card, or the content with the
 * link beside it.
 */
export function normalizeContent(c: OutputContent): OutputContent {
  if (c.kind !== "doc" || c.source) return c;
  const text = c.html.replace(/<[^>]+>/g, " ").replace(/&amp;/g, "&").trim();
  const only = /^(https?:\/\/\S+)$/.exec(text);
  if (only) return { kind: "link", url: only[1]! };
  return c;
}
