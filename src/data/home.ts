import { services } from './services';

// Home page copy. Replace `metrics` and add `testimonials` with real numbers and quotes —
// the Client Voices section stays hidden until at least one real testimonial is added.

export const statements = [
  { n: '04', title: 'Discover', text: 'We start with your customers, your numbers and your competitors, then decide what is worth building.' },
  { n: '03', title: 'Build', text: 'Design and engineering under one roof: fast, accessible products tested on real devices, from flagship phones to old Androids.' },
  { n: '02', title: 'Run', text: 'Launch is not the end. We host, monitor, update and support what we build, so the platform your customers rely on keeps working.' },
  { n: '01', title: 'Grow', text: 'New features, SEO, content and automation keep it improving, with reports that show what moved and why.' },
];

/** Studio commitments (not client results). Swap for real results when you have them. */
export const metrics = [
  { value: '1', label: 'Team, build to run', text: 'The people who design and build your product are the people who host, support and improve it.' },
  { value: String(services.length), label: 'Services, one roof', text: 'Product, design, engineering, AI and marketing in one studio, so nothing gets lost in hand-offs.' },
  { value: '24h', label: 'Reply time', text: 'Every enquiry and support request gets a real reply within one working day.' },
  { value: '100', label: 'SEO score target', text: 'Every site we ship aims for a perfect Lighthouse SEO and accessibility score.' },
  { value: '3D', label: 'Built in-house', text: 'WebGPU, three.js and GSAP motion, crafted by us, not bought from a template.' },
];

export type Testimonial = { quote: string; name: string; role: string; company: string };
export const testimonials: Testimonial[] = [];
