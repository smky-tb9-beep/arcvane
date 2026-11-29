import { describe, expect, it } from 'vitest';
import { joinBase } from '../../src/lib/url';

describe('withBase / joinBase', () => {
  it('prefixes a sub-path base', () => {
    expect(joinBase('/arcvane-website/', '/work')).toBe('/arcvane-website/work');
    expect(joinBase('/arcvane-website/', 'work')).toBe('/arcvane-website/work');
    expect(joinBase('/arcvane-website', '/work')).toBe('/arcvane-website/work');
  });

  it('works at domain root', () => {
    expect(joinBase('/', '/work')).toBe('/work');
    expect(joinBase('/', '/')).toBe('/');
  });

  it('maps the root path to the base itself', () => {
    expect(joinBase('/arcvane-website/', '/')).toBe('/arcvane-website/');
  });

  it('leaves external, mailto and hash links untouched', () => {
    expect(joinBase('/x/', 'mailto:a@b.c')).toBe('mailto:a@b.c');
    expect(joinBase('/x/', 'https://example.com')).toBe('https://example.com');
    expect(joinBase('/x/', '#top')).toBe('#top');
  });
});
