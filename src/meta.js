/** The part of a page that search engines and link previews read. */
export function meta({ title, description, url, image, alt }) {
  const picture = image && [
    ['property', 'og:image', image], ['property', 'og:image:type', 'image/png'], ['property', 'og:image:width', 1200], ['property', 'og:image:height', 630], ['property', 'og:image:alt', alt],
    ['name', 'twitter:image', image], ['name', 'twitter:image:alt', alt],
  ];
  const tags = [
    ['name', 'description', description], ['property', 'og:site_name', 'agentsl2l'], ['property', 'og:type', 'website'],
    ['property', 'og:title', title], ['property', 'og:description', description], ['property', 'og:url', url],
    ['name', 'twitter:card', image ? 'summary_large_image' : 'summary'], ['name', 'twitter:title', title], ['name', 'twitter:description', description],
    ...(picture ?? []),
  ];
  return [
    `<title>${escape(title)}</title>`,
    ...tags.map(([kind, name, content]) => `<meta ${kind}="${name}" content="${escape(content)}">`),
    `<link rel="canonical" href="${escape(url)}">`,
    '<meta name="theme-color" content="#f9dfe1">',
    '<link rel="icon" href="/icon.svg" type="image/svg+xml">',
    '<link rel="apple-touch-icon" href="/icon.png">',
  ].join('\n');
}

/** Make text safe to put inside HTML or SVG. */
export const escape = (value) => String(value).replace(/[&<>"']/g, (char) => `&#${char.charCodeAt(0)};`);

/** The address visitors use, which a host's proxy passes on. */
export function originOf({ headers }) {
  const host = /^[a-z0-9.-]+(:\d+)?$/i.test(headers.host ?? '') ? headers.host : 'localhost';
  const isLocal = /^(localhost|127\.0\.0\.1)(:|$)/.test(host);
  return `${isLocal ? 'http' : 'https'}://${host}`;
}
