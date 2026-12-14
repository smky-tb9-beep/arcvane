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

// Ordered build → run → grow: what we make, what we keep running, then the growth and creative work around it.
export const services: Service[] = [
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
    slug: 'platforms',
    name: 'Learning Platforms & SaaS',
    short: 'Platforms',
    summary: 'Learning management systems, portals and SaaS products that we design, build and keep running, with your users, content and payments in one place.',
    deliverables: ['Custom LMS and course platforms', 'Student, client and member portals', 'Subscriptions, payments and dashboards', 'Hosting, updates and a feature roadmap'],
    process: ['Map users, roles and journeys', 'Design the core product', 'Build, test and move your data in', 'Launch, run and keep shipping'],
    faq: [
      { q: 'Do you run the platform after launch?', a: 'Yes. We host it, monitor it, fix issues and keep shipping improvements, so you can focus on your learners and customers.' },
      { q: 'Can we start small?', a: 'Yes. We launch the core features first and add more as real usage shows what is needed.' },
    ],
  },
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
    slug: 'care',
    name: 'Hosting, Care & Support',
    short: 'Care',
    summary: 'We keep what we build running: hosting, monitoring, security, backups, updates and a real person to talk to when something needs to change.',
    deliverables: ['Managed hosting and uptime monitoring', 'Security updates and regular backups', 'Content changes and bug fixes', 'Monthly health and performance reports'],
    process: ['Take over hosting and set up monitoring', 'Agree response times', 'Maintain, update and fix', 'Report monthly and plan improvements'],
    faq: [
      { q: 'Can you look after a site or platform you did not build?', a: 'Usually, yes. We start with a health check, fix what is urgent, then take over day-to-day care.' },
      { q: 'How quickly do you respond?', a: 'Support requests get a real reply within one working day, and anything that takes your site down is handled first.' },
    ],
  },
  {
    slug: 'ecommerce',
    name: 'E-commerce Solutions',
    short: 'E-commerce',
    summary: 'Online stores that are fast, easy to manage and built to sell — with checkout, delivery and WhatsApp ordering set up.',
    deliverables: ['Custom, Shopify and WooCommerce stores', 'Online payments, cash on delivery and shipping', 'Product, stock and order management', 'Abandoned-cart and order automations'],
    process: ['Plan catalogue and checkout', 'Design the store', 'Build, connect payments and test orders', 'Launch and grow sales'],
    faq: [
      { q: 'Can customers pay cash on delivery?', a: 'Yes. We set up the payment options your customers actually use, including cash on delivery.' },
      { q: 'Can we add products ourselves?', a: 'Yes. Every store comes with a simple admin and a walkthrough for your team.' },
    ],
  },
  {
    slug: 'apps',
    name: 'Mobile App Design',
    short: 'Apps',
    summary: 'Mobile app design and development for iOS and Android — smooth, focused experiences that people keep coming back to.',
    deliverables: ['App UX and interface design', 'iOS and Android development', 'Backend, login and notifications', 'App Store and Play Store launch'],
    process: ['Define the core features', 'Design and prototype', 'Build and test on devices', 'Launch and iterate'],
    faq: [
      { q: 'Do we need separate iOS and Android apps?', a: 'Usually not. We build cross-platform so one codebase serves both.' },
      { q: 'Should we start with an app or a website?', a: 'We will tell you honestly — many businesses get further, faster with a strong mobile website first.' },
    ],
  },
  {
    slug: 'uiux',
    name: 'UI/UX Design',
    short: 'UI/UX',
    summary: 'Interfaces that feel obvious to use — researched, wireframed and designed so people find what they need and act on it.',
    deliverables: ['User flows and wireframes', 'High-fidelity UI in Figma', 'Clickable prototypes', 'Design systems and handoff'],
    process: ['Understand users and goals', 'Wireframe the key journeys', 'Design and prototype', 'Test, refine and hand off'],
    faq: [
      { q: 'Can you redesign our existing product?', a: 'Yes. We start with an audit of what works today, then improve the journeys that matter most.' },
      { q: 'Do you work with our developers?', a: 'Yes — we hand off organised Figma files and stay available while they build.' },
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
      { q: 'Do you guarantee first place?', a: 'No honest studio can. We commit to clear work, clear reporting and measurable progress.' },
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
  {
    slug: 'content',
    name: 'Content Creation',
    short: 'Content',
    summary: 'Blogs, copy, graphics and video made to a plan — content that answers your customers’ questions and keeps your brand visible.',
    deliverables: ['Website and landing-page copy', 'SEO blogs and articles', 'Social graphics and carousels', 'Product photography direction'],
    process: ['Topics from real customer questions', 'Monthly content calendar', 'Create and approve', 'Publish and measure'],
    faq: [
      { q: 'Will the content sound like us?', a: 'Yes. We document your tone of voice first and you approve everything before it goes live.' },
      { q: 'Can you write in Urdu as well as English?', a: 'Yes — bilingual content is something we do regularly.' },
    ],
  },
  {
    slug: 'branding',
    name: 'Branding',
    short: 'Branding',
    summary: 'A clear, memorable identity — logo, colour, type and voice — that makes your business recognisable everywhere it shows up.',
    deliverables: ['Logo and visual identity', 'Colour, type and brand guidelines', 'Brand voice and messaging', 'Stationery and social templates'],
    process: ['Research the market and audience', 'Explore creative directions', 'Refine the chosen identity', 'Deliver guidelines and assets'],
    faq: [
      { q: 'Can you refresh our brand rather than start over?', a: 'Yes. Many clients need an evolution that keeps the recognition they have already earned.' },
      { q: 'What files do we get?', a: 'Every logo in vector and web formats, plus guidelines and ready-made templates.' },
    ],
  },
  {
    slug: 'graphic',
    name: 'Graphic Design',
    short: 'Graphics',
    summary: 'Print and digital design — social posts, ads, packaging and brochures — consistent with your brand and built to be noticed.',
    deliverables: ['Social media and ad creatives', 'Packaging and labels', 'Brochures, flyers and menus', 'Presentations and pitch decks'],
    process: ['Brief and references', 'First concepts', 'Revisions', 'Print-ready and web files'],
    faq: [
      { q: 'Do you handle printing?', a: 'We prepare print-ready files to your printer’s specification and can recommend printers.' },
      { q: 'Can we order designs on an ongoing basis?', a: 'Yes. Many clients keep a monthly design allowance for regular content.' },
    ],
  },
  {
    slug: 'video',
    name: 'Video Editing',
    short: 'Video',
    summary: 'Edited, colour-graded video for ads, reels, YouTube and brand stories — cut to hold attention from the first second.',
    deliverables: ['Short-form reels, shorts and TikToks', 'YouTube and long-form editing', 'Colour grading, sound and captions', 'Motion graphics and brand intros'],
    process: ['Brief, hook and storyboard', 'First cut from your footage', 'Grade, sound and captions', 'Final exports for every platform'],
    faq: [
      { q: 'Do you shoot the footage too?', a: 'We edit footage you supply and can arrange filming for larger productions.' },
      { q: 'How many revisions are included?', a: 'Two rounds of changes on every edit, agreed up front so nothing drags on.' },
    ],
  },
  {
    slug: 'consulting',
    name: 'Consulting Services',
    short: 'Consulting',
    summary: 'Straight advice on your digital presence — what to fix, what to build next and where your budget will do the most good.',
    deliverables: ['Website and marketing audits', 'Digital strategy and roadmap', 'Tool and platform selection', 'Team training and workshops'],
    process: ['Discovery call', 'Audit and research', 'Written recommendations', 'Follow-up and support'],
    faq: [
      { q: 'Do we have to hire you to build what you recommend?', a: 'No. The roadmap is yours to use with any team.' },
      { q: 'How long does an audit take?', a: 'Most audits are delivered within one to two weeks.' },
    ],
  },
];

export const getService = (slug: string) => services.find((s) => s.slug === slug);
