import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

/**
 * Retains Wikipedia's continent membership lists ("List of ... countries by
 * area") as a pinned snapshot, so builds and validation stay offline and the
 * revision that was reviewed is on record. Run with `npm run data:wikipedia`
 * (needs the network). Pass revision ids to re-pin; otherwise the current
 * revision is fetched and recorded.
 */
const PAGES = [
  { continent: "Africa", title: "List of African countries by area" },
  { continent: "Asia", title: "List of Asian countries by area" },
  { continent: "Europe", title: "List of European countries by area" },
  { continent: "North America", title: "List of North American countries by area" },
  { continent: "Oceania", title: "List of Oceanian countries by area" },
  { continent: "South America", title: "List of South American countries by area" },
] as const;

const API = "https://en.wikipedia.org/w/api.php";
const USER_AGENT = "SubdivisionQuiz-data/1.0 (static quiz site; contact via repository)";

async function api(params: Record<string, string>) {
  const url = `${API}?${new URLSearchParams({ format: "json", formatversion: "2", ...params })}`;
  for (let attempt = 1; ; attempt += 1) {
    const response = await fetch(url, { headers: { "User-Agent": USER_AGENT } });
    if (response.ok) {
      return response.json();
    }
    if (response.status !== 429 || attempt >= 5) {
      throw new Error(`Wikipedia API ${response.status} for ${params.titles || params.revids || params.oldid}`);
    }
    // be polite: back off when the API asks us to slow down
    await new Promise((resolve) => setTimeout(resolve, 5000 * attempt));
  }
}

function decode(text: string) {
  return text
    .replace(/&amp;/g, "&")
    .replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(Number(code)))
    .replace(/&#x([0-9a-f]+);/gi, (_, code) => String.fromCodePoint(parseInt(code, 16)))
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'");
}

/** Rows of the first wikitable: the linked article title of the entity and its rank cell. */
export function parseEntries(html: string) {
  const start = html.search(/<table[^>]*wikitable/);
  if (start < 0) {
    throw new Error("No wikitable found.");
  }
  const end = html.indexOf("</table>", start);
  const table = html.slice(start, end);
  const entries: Array<{ title: string; rank: number | null }> = [];
  for (const row of table.match(/<tr[^>]*>[\s\S]*?<\/tr>/g) || []) {
    const [first, second] = row.match(/<t[dh][^>]*>[\s\S]*?<\/t[dh]>/g) || [];
    if (!first || !second || !/<td/.test(first)) {
      continue;
    }
    const link = second.match(/<a [^>]*title="([^"]+)"/) || first.match(/<a [^>]*title="([^"]+)"/);
    if (!link?.[1]) {
      continue;
    }
    const rank = first.replace(/<[^>]+>/g, "").match(/\d+/);
    entries.push({ title: decode(link[1]), rank: rank ? Number(rank[0]) : null });
  }
  return entries;
}

async function main() {
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
  const pins = new Map<string, number>();
  for (const arg of process.argv.slice(2)) {
    const [continent, revision] = arg.split("=");
    pins.set(continent, Number(revision));
  }

  const pages = [];
  for (const page of PAGES) {
    let revisionId = pins.get(page.continent);
    let revisionTimestamp = "";
    const meta = await api({
      action: "query",
      prop: "revisions",
      rvprop: "ids|timestamp",
      ...(revisionId ? { revids: String(revisionId) } : { titles: page.title }),
    });
    const revision = meta.query.pages[0].revisions[0];
    revisionId = revision.revid;
    revisionTimestamp = revision.timestamp;
    const parsed = await api({ action: "parse", oldid: String(revisionId), prop: "text" });
    const entries = parseEntries(parsed.parse.text);
    console.log(`${page.continent}: ${entries.length} entries from revision ${revisionId}`);
    pages.push({ continent: page.continent, title: page.title, revisionId, revisionTimestamp, entries });
  }

  mkdirSync(path.join(root, "data/canonical/wikipedia"), { recursive: true });
  writeFileSync(
    path.join(root, "data/canonical/wikipedia/continents.json"),
    JSON.stringify(
      {
        schemaVersion: "1.0.0",
        source: "Wikipedia",
        license: "CC BY-SA 4.0",
        licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0/",
        retrievedAt: new Date().toISOString().slice(0, 10),
        reason:
          "Continent membership as listed by Wikipedia's continent area lists. Retained so builds and validation stay offline and the reviewed revision is on record.",
        pages,
      },
      null,
      2,
    ) + "\n",
  );
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  main().catch((error) => {
    console.error(error);
    process.exit(1);
  });
}
