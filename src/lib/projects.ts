import { getCollection } from "astro:content";

export async function getProjectOverview() {
  const portfolio = await getCollection("portfolio", ({ data }) => !data.personal);

  // The legacy HAW and PMC entries repeat the School Malaria Parasitaemia Survey.
  // Keep the SMPS write-up in the overview and preserve all existing portfolio anchors.
  return portfolio
    .filter(({ id }) => id !== "haw" && id !== "pmc")
    .sort((a, b) => Number(b.data.featured) - Number(a.data.featured))
    .map(({ data, id, body }) => {
      const text = (data.excerpt || body || "").replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
      return {
        title: data.title.trim(),
        meta: data.label ?? "Case study",
        description: text.length > 190 ? text.slice(0, 190).replace(/\s+\S*$/, "") + "…" : text,
        href: data.externalUrl ?? `/portfolio/#${id}`,
        external: !!data.externalUrl,
      };
    });
}
