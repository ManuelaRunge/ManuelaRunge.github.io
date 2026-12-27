import { defineCollection, z } from "astro:content";
import { glob } from "astro/loaders";

const publications = defineCollection({
  loader: glob({ pattern: "**/*.md", base: "./_publications" }),
  schema: z.object({
    title: z.string(),
    date: z.coerce.date(),
    venue: z.string().optional(),
    paperurl: z.string().optional(),
    citation: z.string().optional(),
    excerpt: z.string().optional(),
    featured: z.boolean().optional().default(false),
    tags: z.array(z.string()).optional(),
  }),
});

const talks = defineCollection({
  loader: glob({ pattern: "**/*.md", base: "./_talks" }),
  schema: z.object({
    title: z.string(),
    date: z.coerce.date(),
    venue: z.string().optional(),
    location: z.string().optional(),
    type: z.string().optional(),
    featured: z.boolean().optional().default(false),
    excerpt: z.string().optional(),
  }),
});

const portfolio = defineCollection({
  loader: glob({ pattern: "**/*.md", base: "./_portfolio" }),
  schema: z.object({
    title: z.string(),
    excerpt: z.string().optional(),
    label: z.string().optional(),
    personal: z.boolean().default(false),
    personalOrder: z.number().int().optional(),
    projectPath: z.string().startsWith("/").optional(),
    listSections: z.array(z.object({
      title: z.string(),
      intro: z.string(),
      entries: z.array(z.object({
        title: z.string(),
        href: z.string().optional(),
        theme: z.string().optional(),
        note: z.string(),
        date: z.coerce.date().optional(),
        status: z.string().optional(),
        links: z.array(z.object({ label: z.string(), href: z.string() })).optional(),
      })).optional(),
    })).optional(),
    externalUrl: z.string().optional(),
    date: z.coerce.date().optional(),
    featured: z.boolean().optional().default(false),
  }),
});

const posts = defineCollection({
  loader: glob({ pattern: "**/*.md", base: "./_posts" }),
  schema: z.object({
    title: z.string(),
    date: z.coerce.date(),
    externalUrl: z.string().url().optional(),
    tags: z.array(z.string()).optional(),
    excerpt: z.string().optional(),
  }),
});

export const collections = { publications, talks, portfolio, posts };
