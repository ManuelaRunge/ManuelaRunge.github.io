export const site = {
  name: "Manuela Runge",
  title: "Manuela Runge, PhD",
  tagline: "Infectious Disease Epidemiologist | Researcher | Analyst",
  description:
    "Epidemiological research, evidence synthesis, modelling and analytical work for infectious disease questions.",
  url: "https://manuelarunge.github.io",
  email: "manuelarunge10@gmail.com",
  location: "Switzerland",
  heroImage: "/images/landscape_TZA1.jpg",
  quoteImage: "/images/100_0324_edited_wide_resized.JPG",
  turtleMark: "/images/rida-turtle.png",
} as const;

export const nav = [
  { label: "Home", href: "/" },
  { label: "About", href: "/about/" },
  { label: "Projects", href: "/projects/" },
  { label: "Publications", href: "/publications/" },
  { label: "Writing", href: "/blog/" },
  { label: "Weekly Radar", href: "/weekly-radar/" },
  { label: "Contact", href: "/collaboration/" },
  { label: "Manuela Runge GmbH", href: "/gmbh/" },
] as const;

export const expertise = [
  {
    title: "Infectious disease epidemiology",
    description: "How patterns of infection vary between places and populations.",
  },
  {
    title: "Mathematical modelling",
    description: "How the timing and reach of an intervention affect its impact.",
  },
  {
    title: "Surveillance and evidence synthesis",
    description: "What surveys, routine data and published studies can tell us together.",
  },
  {
    title: "Scientific communication",
    description: "Making research accessible through writing, figures, peer review and conference reports.",
  },
] as const;

export const countries = [
  { code: "DE", name: "Germany" },
  { code: "CH", name: "Switzerland" },
  { code: "TZ", name: "Tanzania" },
  { code: "US", name: "United States" },
] as const;

export const social = {
  googlescholar:
    "https://scholar.google.com/citations?user=XhVEFQQAAAAJ&hl=en&oi=ao",
  orcid: "https://orcid.org/0000-0001-9918-760X",
  pubmed: "https://www.ncbi.nlm.nih.gov/pubmed/?term=manuela+runge",
  researchgate: "https://www.researchgate.net/profile/Manuela_Runge",
  github: "https://github.com/ManuelaRunge",
  linkedin: "https://www.linkedin.com/in/manuelarunge",
  bluesky: "https://bsky.app/profile/manuelarunge.bsky.social",
  twitter: "https://twitter.com/RungeManuela",
  kaggle: "https://www.kaggle.com/manuelarunge",
  stackoverflow: "https://stackoverflow.com/users/5513271/manuela-r",
} as const;
