/**
 * Workspace people directory. Big on purpose (a few hundred people) so every
 * picker is built to search, not to list everything. Replaced by a Convex
 * query later; keep the shape.
 */
export type Person = { id: string; name: string; email: string; title: string; team: string; avatarVersion?: string };

const FIRST = ["Ada", "Tunde", "Chidi", "Mira", "Kemi", "Sam", "Lola", "Ifeoma", "Musa", "Zara", "Noah", "Amaka", "Leo", "Priya", "Ken", "Sade", "Omar", "Ivy", "Femi", "Grace", "Ravi", "Tola", "Ben", "Uche", "Nia", "Eli", "Bisi", "Dan", "Yara", "Seun"];
const LAST = ["Obi", "Kalu", "Eze", "Shah", "Adeyemi", "Cole", "Bello", "Okafor", "Danjuma", "Ali", "Park", "Nwosu", "Grant", "Rao", "Ito", "Lawal", "Haddad", "Chen", "Ajayi", "Mensah", "Patel", "Osei", "Hart", "Ibe", "Kim", "Moore", "Ade", "Ford", "Saleh", "Bakare"];
const TEAMS = ["Marketing", "Design", "Engineering", "Sales", "Operations", "People", "Finance", "Support"];
const TITLES = ["Lead", "Manager", "Designer", "Engineer", "Writer", "Analyst", "Coordinator", "Specialist"];

const CORE: Person[] = [
  { id: "ada", name: "Ada Obi", email: "ada@squircle.app", title: "Head of Marketing", team: "Marketing" },
  { id: "tunde", name: "Tunde Kalu", email: "tunde@squircle.app", title: "Frontend Engineer", team: "Engineering" },
  { id: "chidi", name: "Chidi Eze", email: "chidi@squircle.app", title: "Product Designer", team: "Design" },
  { id: "mira", name: "Mira Shah", email: "mira@agency.co", title: "Brand Consultant", team: "Marketing" },
];

function generate(): Person[] {
  const out: Person[] = [...CORE];
  const seen = new Set(out.map((p) => p.name));
  for (let i = 0; out.length < 320; i++) {
    const name = `${FIRST[i % FIRST.length]} ${LAST[(i * 7 + Math.floor(i / FIRST.length)) % LAST.length]}`;
    if (seen.has(name)) continue;
    seen.add(name);
    const team = TEAMS[i % TEAMS.length]!;
    out.push({
      id: `p${i}`,
      name,
      email: `${name.toLowerCase().replace(/\s+/g, ".")}@squircle.app`,
      title: `${team} ${TITLES[(i * 3) % TITLES.length]}`,
      team,
    });
  }
  return out;
}

export const PEOPLE: Person[] = generate();

/** Simple ranked search: name/email prefix first, then contains. Limited for speed. */
export function searchPeople(query: string, limit = 30): Person[] {
  const q = query.trim().toLowerCase();
  if (!q) return PEOPLE.slice(0, limit);
  const starts: Person[] = [];
  const contains: Person[] = [];
  for (const p of PEOPLE) {
    const hay = `${p.name} ${p.email} ${p.team} ${p.title}`.toLowerCase();
    if (p.name.toLowerCase().startsWith(q) || p.name.toLowerCase().split(" ").some((w) => w.startsWith(q))) starts.push(p);
    else if (hay.includes(q)) contains.push(p);
    if (starts.length >= limit) break;
  }
  return [...starts, ...contains].slice(0, limit);
}
