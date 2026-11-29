import type { ServiceSlug } from '../lib/workSchema';

export type Service = {
  slug: ServiceSlug;
  name: string;
  short: string;
  summary: string;
  deliverables: string[];
  process: string[];
  faq: { q: string; a: string }[];
};

export const services: Service[] = [
  {
    slug: 'ai',
    name: 'AI & Automation',
    short: 'AI',
    summary: 'Chatbots, lead qualification and workflow automation that answer customers instantly and take repetitive work off your team.',
    deliverables: ['AI chat assistants trained on your business', 'Lead capture and qualification flows', 'CRM, email and WhatsApp automations', 'Internal tools and document automation'],
    process: ['Map the tasks worth automating', 'Prototype with real data', 'Integrate with your tools', 'Measure hours saved and iterate'],
    faq: [
      { q: 'Do we need technical staff to run it?', a: 'No. We set everything up, document it, and support it after launch.' },
      { q: 'Is our data safe?', a: 'We use providers with business data agreements and only connect the data the automation needs.' },
    ],
  },
  {
    slug: 'web',
    name: 'Web Development',
    short: 'Web',
    summary: 'Fast, custom websites with real 3D and motion — built to load quickly, rank well and turn visitors into enquiries.',
    deliverables: ['Custom design and development', '3D, WebGPU and scroll animation', 'Contact, booking and lead forms', 'Hosting, care and performance monitoring'],
    process: ['Discovery and sitemap', 'Design direction', 'Build and test on real devices', 'Launch and care'],
    faq: [
      { q: 'Will it work on older phones?', a: 'Yes. Every 3D scene has a lighter version and a still fallback, so the site always works.' },
      { q: 'Can we update the content?', a: 'Content updates are handled through a care plan, usually within two working days.' },
    ],
  },
  {
    slug: 'seo',
    name: 'SEO',
    short: 'SEO',
    summary: 'Technical SEO, content and local search that bring the right people to your site — and keep them coming.',
    deliverables: ['Technical audit and fixes', 'Keyword and content strategy', 'Google Business Profile and local SEO', 'Monthly ranking and traffic reports'],
    process: ['Audit and benchmark', 'Fix the foundations', 'Publish and earn links', 'Report and refine monthly'],
    faq: [
      { q: 'How long until we see results?', a: 'Technical fixes show within weeks; content and authority usually build over three to six months.' },
      { q: 'Do you guarantee first place?', a: 'No honest agency can. We commit to clear work, clear reporting and measurable progress.' },
    ],
  },
  {
    slug: 'social',
    name: 'Social Media Marketing',
    short: 'Social',
    summary: 'Content, campaigns and paid social that build an audience around your brand and turn attention into customers.',
    deliverables: ['Content strategy and calendars', 'Short-form video and design', 'Paid campaigns on Meta, TikTok and LinkedIn', 'Community management and reporting'],
    process: ['Audience and brand research', 'Content system and templates', 'Publish and promote', 'Analyse and double down'],
    faq: [
      { q: 'Which platforms should we be on?', a: 'Where your customers already are. We recommend one or two platforms done well over five done badly.' },
      { q: 'Do you create the content?', a: 'Yes — strategy, design, video and copy, with your approval before anything is published.' },
    ],
  },
];

export const getService = (slug: string) => services.find((s) => s.slug === slug);
