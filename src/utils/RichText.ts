/**
 * Minimal RTE HTML sanitiser for host-supplied rich text (e.g. CMS long
 * descriptions). Strips scripts, event handlers, and dangerous URLs while
 * keeping common formatting tags.
 */

import { isSafeNavigationUrl } from './UrlSafety.js';

const ALLOWED_TAGS = new Set([
  'p',
  'br',
  'strong',
  'b',
  'em',
  'i',
  'u',
  'ul',
  'ol',
  'li',
  'a',
  'h2',
  'h3',
  'h4',
  'blockquote',
  'span',
  'div'
]);

const ALLOWED_ATTRS: Record<string, ReadonlySet<string>> = {
  a: new Set(['href', 'title', 'target', 'rel'])
};

const VOID_TAGS = new Set(['br']);
const DISCARD_CONTENT_TAGS = new Set(['script', 'style', 'template', 'iframe', 'object', 'embed']);
const ATTRIBUTE_PATTERN = /([^\s"'=<>`]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;
const TOKEN_PATTERN = /<!--[\s\S]*?-->|<![^>]*>|<\/?([A-Za-z][\w:-]*)(?:\s[^<>]*?)?>/g;

const NAMED_ENTITIES: Record<string, string> = {
  amp: '&',
  apos: "'",
  gt: '>',
  lt: '<',
  nbsp: '\u00a0',
  quot: '"'
};

function decodeEntities(value: string): string {
  return value.replace(
    /&(#x[0-9a-f]+|#\d+|amp|apos|gt|lt|nbsp|quot);?/gi,
    (entity, body: string) => {
      if (body[0] !== '#') {
        return NAMED_ENTITIES[body.toLowerCase()] ?? entity;
      }

      const hexadecimal = body[1]?.toLowerCase() === 'x';
      const digits = body.slice(hexadecimal ? 2 : 1);
      const codePoint = Number.parseInt(digits, hexadecimal ? 16 : 10);
      if (!Number.isSafeInteger(codePoint) || codePoint <= 0 || codePoint > 0x10ffff) {
        return '\ufffd';
      }
      return String.fromCodePoint(codePoint);
    }
  );
}

function parseAttributes(source: string, tag: string): Map<string, string> {
  const attributes = new Map<string, string>();
  const allowed = ALLOWED_ATTRS[tag];
  if (!allowed) return attributes;

  for (const match of source.matchAll(ATTRIBUTE_PATTERN)) {
    const name = match[1]?.toLowerCase();
    if (!name || !allowed.has(name)) continue;
    attributes.set(name, decodeEntities(match[2] ?? match[3] ?? match[4] ?? ''));
  }
  return attributes;
}

function appendElement(parent: ParentNode, tag: string, token: string): HTMLElement | null {
  const element = document.createElement(tag);
  const attributes = parseAttributes(token.slice(token.indexOf(tag) + tag.length, -1), tag);

  if (tag === 'a') {
    const href = attributes.get('href');
    if (href && isSafeNavigationUrl(href)) {
      element.setAttribute('href', href);
    }
    if (attributes.has('title')) {
      element.setAttribute('title', attributes.get('title') ?? '');
    }
    const target = attributes.get('target');
    if (target === '_blank' || target === '_self') {
      element.setAttribute('target', target);
    }
    const rel = (attributes.get('rel') ?? '').split(/\s+/).filter(Boolean);
    if (target === '_blank') {
      if (!rel.includes('noopener')) rel.push('noopener');
      if (!rel.includes('noreferrer')) rel.push('noreferrer');
    }
    if (rel.length > 0) {
      element.setAttribute('rel', rel.join(' '));
    }
  }

  parent.appendChild(element);
  return element;
}

function parseSanitizedRichText(html: string, fragment: DocumentFragment): void {
  const stack: Array<{ tag: string; parent: ParentNode; discarded: boolean }> = [
    { tag: '#root', parent: fragment, discarded: false }
  ];
  let cursor = 0;

  for (const match of html.matchAll(TOKEN_PATTERN)) {
    const token = match[0];
    const index = match.index ?? 0;
    const current = stack[stack.length - 1];
    if (!current) break;

    if (!current.discarded && index > cursor) {
      current.parent.appendChild(
        document.createTextNode(decodeEntities(html.slice(cursor, index)))
      );
    }

    const tag = match[1]?.toLowerCase();
    if (tag) {
      const closing = token.startsWith('</');
      if (closing) {
        for (let i = stack.length - 1; i > 0; i--) {
          if (stack[i]?.tag === tag) {
            stack.length = i;
            break;
          }
        }
      } else {
        const discarded = current.discarded || DISCARD_CONTENT_TAGS.has(tag);
        const allowed = ALLOWED_TAGS.has(tag);
        const selfClosing = token.endsWith('/>') || VOID_TAGS.has(tag);
        const parent = discarded
          ? current.parent
          : allowed
            ? (appendElement(current.parent, tag, token) ?? current.parent)
            : current.parent;
        if (!selfClosing) {
          stack.push({ tag, parent, discarded });
        }
      }
    }
    cursor = index + token.length;
  }

  const current = stack[stack.length - 1];
  if (current && !current.discarded && cursor < html.length) {
    current.parent.appendChild(document.createTextNode(decodeEntities(html.slice(cursor))));
  }
}

/**
 * Parse `html` and return a sanitised `DocumentFragment` safe to append.
 * Returns an empty fragment for blank input.
 */
export function createSanitizedRichTextFragment(html: string): DocumentFragment {
  const fragment = document.createDocumentFragment();
  const trimmed = html.trim();
  if (trimmed === '') {
    return fragment;
  }

  parseSanitizedRichText(trimmed, fragment);
  return fragment;
}

/**
 * Replace `container` children with sanitised rich-text content.
 */
export function setSanitizedRichText(container: HTMLElement, html: string): void {
  container.replaceChildren(...Array.from(createSanitizedRichTextFragment(html).childNodes));
}
