// Home page copy. Replace `metrics` and add `testimonials` with real numbers and quotes —
// the Client Voices section stays hidden until at least one real testimonial is added.

export const statements = [
  { n: '04', title: 'Discover', text: 'We start with your customers, your numbers and your competitors — then decide what is worth building.' },
  { n: '03', title: 'Design', text: 'Bold, editorial design with real 3D and motion, built around one goal: make people stop and pay attention.' },
  { n: '02', title: 'Build', text: 'Fast, accessible, search-ready code tested on real devices — from flagship phones to five-year-old Androids.' },
  { n: '01', title: 'Grow', text: 'SEO, social and automation keep working after launch, with reports that show what moved and why.' },
];

/** Studio commitments (not client results). Swap for real results when you have them. */
export const metrics = [
  { value: '4', label: 'Core services', text: 'AI, web, SEO and social under one roof — one team, one plan.' },
  { value: '100', label: 'SEO score target', text: 'Every site we ship aims for a perfect Lighthouse SEO and accessibility score.' },
  { value: '24h', label: 'Reply time', text: 'Every enquiry gets a real reply from the studio within one working day.' },
  { value: '2', label: 'Revision rounds', text: 'Included on every build, so the final site is exactly what you need.' },
  { value: '3D', label: 'Built in-house', text: 'WebGPU, three.js and GSAP motion — crafted by us, not bought from a template.' },
];

export type Testimonial = { quote: string; name: string; role: string; company: string };
export const testimonials: Testimonial[] = [];
