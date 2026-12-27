import { expect, it } from 'vitest';
import { enquiryHtml } from '../../server/template.mjs';

it('escapes everything the visitor typed and keeps line breaks', () => {
  const bad = '<img src=x onerror="a">';
  const html = enquiryHtml({
    services: `Web Development, ${bad}`, description: `One\n${bad}`, timeline: 'Flexible',
    name: bad, email: `a"b@example.com`, company: bad, country: bad,
  });
  expect(html).not.toContain('<img src=x');
  expect(html).not.toContain('a"b@');
  expect(html).toContain('One<br>&#60;img');
});
