import { getCollection } from "astro:content";

export async function getProjectOverview(limitPerType?: number) {
  const [publications, talks, portfolio] = await Promise.all([
    getCollection("publications"),
    getCollection("talks"),
    getCollection("portfolio", ({ data }) => !data.personal),
  ]);

  const papers = publications
    .sort((a, b) => b.data.date.valueOf() - a.data.date.valueOf())
    .slice(0, limitPerType);
  const presentations = talks
    .sort((a, b) => b.data.date.valueOf() - a.data.date.valueOf())
    .slice(0, limitPerType);
  const work = [
    ...papers.map(({ id, data }) => ({
      title: data.title,
      meta: `Paper · ${data.venue ?? "Publication"} · ${data.date.getUTCFullYear()}`,
      date: data.date,
      href: data.paperurl || `/publications/#${id}`,
      external: !!data.paperurl,
    })),
    ...presentations.map(({ id, data }) => ({
      title: data.title,
      meta: `${data.type ?? "Talk"} · ${data.venue ?? "Presentation"} · ${data.date.getUTCFullYear()}`,
      date: data.date,
      href: `/talks/#${id}`,
      external: false,
    })),
  ].sort((a, b) => b.date.valueOf() - a.date.valueOf());

  // The legacy HAW and PMC entries repeat the School Malaria Parasitaemia Survey.
  // Keep the SMPS write-up in the overview and preserve all existing portfolio anchors.
  const projects = portfolio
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

  return { work, projects };
}
