import { describe, expect, it } from 'vitest';
import { createSanitizedRichTextFragment, setSanitizedRichText } from '../../src/utils/RichText.js';

describe('RichText', () => {
  it('preserves supported formatting and safe links', () => {
    const fragment = createSanitizedRichTextFragment(
      '<p>Hello <strong>world</strong> <a href="https://example.com/?a=1&amp;b=2" target="_blank">link</a></p>'
    );
    const wrapper = document.createElement('div');
    wrapper.appendChild(fragment);

    expect(wrapper.querySelector('strong')?.textContent).toBe('world');
    const link = wrapper.querySelector('a');
    expect(link?.getAttribute('href')).toBe('https://example.com/?a=1&b=2');
    expect(link?.getAttribute('rel')).toContain('noopener');
    expect(link?.getAttribute('rel')).toContain('noreferrer');
  });

  it.each([
    'javascript:alert(1)',
    'java&#x09;script:alert(1)',
    'java&#10;script:alert(1)',
    'data:text/html,<script>alert(1)</script>',
    'vbscript:msgbox(1)'
  ])('removes dangerous href %s', (href) => {
    const fragment = createSanitizedRichTextFragment(`<a href="${href}">unsafe</a>`);
    const wrapper = document.createElement('div');
    wrapper.appendChild(fragment);

    expect(wrapper.querySelector('a[href]')).toBeNull();
    expect(wrapper.querySelector('script')).toBeNull();
  });

  it('does not create executable elements or event attributes', () => {
    const container = document.createElement('div');

    setSanitizedRichText(
      container,
      '<script>alert(1)</script><style>body{display:none}</style><img src=x onerror=alert(1)><p onclick="alert(1)">safe</p>'
    );

    expect(container.querySelector('script')).toBeNull();
    expect(container.querySelector('style')).toBeNull();
    expect(container.querySelector('img')).toBeNull();
    expect(container.querySelector('p')?.hasAttribute('onclick')).toBe(false);
    expect(container.textContent).toBe('safe');
  });
});
