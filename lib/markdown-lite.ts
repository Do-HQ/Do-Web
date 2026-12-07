/**
 * Plain text or light Markdown (as agents write emails and posts) to simple
 * HTML: headings, paragraphs, line breaks, **bold**, *italic*, [links](url)
 * and bullet lists. HTML that's already HTML is kept as it is.
 */
export function textToHtml(text: string): string {
  if (/<(p|h[1-6]|ul|ol|li|strong|em|br|div)[\s>/]/i.test(text)) return text;
  const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const inline = (s: string) =>
    esc(s)
      .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
      .replace(/(^|[^*])\*([^*\s][^*]*?)\*(?!\*)/g, "$1<em>$2</em>")
      .replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, '<a href="$2">$1</a>');
  return text
    .replace(/\r\n/g, "\n")
    .split(/\n{2,}/)
    .map((para) => {
      const lines = para.split("\n").filter((l) => l.trim() !== "");
      if (lines.length === 0) return "";
      const h = /^(#{1,3})\s+(.*)$/.exec(lines[0]!);
      if (h && lines.length === 1) return `<h${Math.min(3, h[1]!.length + 1)}>${inline(h[2]!)}</h${Math.min(3, h[1]!.length + 1)}>`;
      if (lines.every((l) => /^\s*[-*•]\s+/.test(l))) return `<ul>${lines.map((l) => `<li>${inline(l.replace(/^\s*[-*•]\s+/, ""))}</li>`).join("")}</ul>`;
      if (lines.every((l) => /^\s*\d+[.)]\s+/.test(l))) return `<ol>${lines.map((l) => `<li>${inline(l.replace(/^\s*\d+[.)]\s+/, ""))}</li>`).join("")}</ol>`;
      return `<p>${lines.map(inline).join("<br>")}</p>`;
    })
    .join("");
}

/** A Markdown table or CSV as columns and rows, for previews. */
export function parseTable(text: string): { columns: string[]; rows: string[][] } | null {
  const lines = text.split("\n").map((l) => l.trim()).filter(Boolean);
  const piped = lines.filter((l) => l.includes("|"));
  if (piped.length >= 2) {
    const cells = (l: string) => l.replace(/^\|/, "").replace(/\|$/, "").split("|").map((c) => c.trim());
    const body = piped.filter((l) => !/^\|?\s*:?-{2,}/.test(l));
    const [head, ...rows] = body.map(cells);
    return head ? { columns: head, rows } : null;
  }
  if (lines.length >= 2 && lines[0]!.includes(",")) {
    const [head, ...rows] = lines.map((l) => l.split(",").map((c) => c.trim()));
    return { columns: head!, rows };
  }
  return null;
}
