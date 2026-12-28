import { getCollection } from "astro:content";

export async function getPublicationOverview() {
  const [papers, talks] = await Promise.all([getCollection("publications"), getCollection("talks")]);
  papers.sort((a, b) => b.data.date.valueOf() - a.data.date.valueOf());
  const presentations = talks
    .sort((a, b) => b.data.date.valueOf() - a.data.date.valueOf())
    .map(({ id, data }) => ({
      title: data.title,
      meta: `${data.type ?? "Talk"} · ${data.venue ?? "Presentation"}`,
      date: data.date,
      href: `/talks/#${id}`,
      external: false,
    }));
  return { papers, presentations };
}

export async function getSelectedWork(limitPerType: number) {
  const { papers, presentations } = await getPublicationOverview();
  return [
    ...papers.slice(0, limitPerType).map(({ id, data }) => ({
      title: data.title,
      meta: `Paper · ${data.venue ?? "Publication"} · ${data.date.getUTCFullYear()}`,
      date: data.date,
      href: data.paperurl || `/publications/#${id}`,
      external: !!data.paperurl,
    })),
    ...presentations.slice(0, limitPerType).map(item => ({
      ...item,
      meta: `${item.meta} · ${item.date.getUTCFullYear()}`,
    })),
  ].sort((a, b) => b.date.valueOf() - a.date.valueOf());
}
