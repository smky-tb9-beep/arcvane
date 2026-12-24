export type BadgeTier = 'silver' | 'gold' | 'platinum' | 'original';

export interface BadgeSpec {
  id: BadgeTier;
  name: string;
  edition: string;
  title: string;
  subtitle: string;
  tagline: string;
  description: string;
  exampleProject: string;
  isOriginal?: boolean;
}

export const STUDIO_URL = 'https://arcsteadstudio.com';

export const BADGES: readonly BadgeSpec[] = [
  {
    id: 'silver',
    name: 'Silver',
    edition: 'Silver',
    title: 'Silver',
    subtitle: 'Digital Services',
    tagline: 'Silver — Digital Services by ArcStead Studio',
    description: 'Brushed satin-silver capsule with a chrome swoosh ring and geometric A emblem.',
    exampleProject: 'northline-seo',
  },
  {
    id: 'gold',
    name: 'Gold',
    edition: 'Gold',
    title: 'Gold',
    subtitle: 'Advanced Solutions',
    tagline: 'Gold — Advanced Solutions by ArcStead Studio',
    description: 'Chamfered smoked-bronze trapezoid with a 24k gold hexagonal crown crest and warm ambient glow.',
    exampleProject: 'minsa-organic',
  },
  {
    id: 'platinum',
    name: 'Platinum',
    edition: 'Platinum',
    title: 'Platinum',
    subtitle: 'Enterprise Grade',
    tagline: 'Platinum — Enterprise Grade by ArcStead Studio',
    description: 'Razor-edged obsidian-crystal frame with a faceted 3D diamond prism and icy specular reflections.',
    exampleProject: 'all-age-care',
  },
  {
    id: 'original',
    name: 'In-house Product',
    edition: 'In-house Product',
    title: 'Arcstead Studio',
    subtitle: 'A product of',
    tagline: 'A product of Arcstead Studio',
    description: 'Smoked graphite-glass capsule wrapped in ArcStead’s electric-lime (#9cff33) plasma ribbon with a graphite 3D cube and engraved studio mark.',
    exampleProject: 'learnisium-hub',
    isOriginal: true,
  },
] as const;

export const getBadge = (tier: BadgeTier): BadgeSpec =>
  BADGES.find((b) => b.id === tier) ?? BADGES[0];

export function buildBadgeHref(tier: BadgeTier, project?: string, caseStudy?: string): string {
  const params = new URLSearchParams({
    utm_source: 'footer-badge',
    utm_medium: tier,
  });
  if (project) params.set('utm_content', project);
  const path = caseStudy ? `/work/${encodeURIComponent(caseStudy)}` : '/';
  return `${STUDIO_URL}${path}?${params.toString()}`;
}
