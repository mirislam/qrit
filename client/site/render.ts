import { guides, information, tools, type Page } from './pages';

const escape = (s: string) => s.replaceAll('&', '&amp;').replaceAll('<', '&lt;')
  .replaceAll('>', '&gt;').replaceAll('"', '&quot;');

function head(page: Page, origin: string) {
  const url = origin + page.path;
  const basic = `<title>${escape(page.title)}</title>
    <meta name="description" content="${escape(page.description)}">`;
  if (page.account) return basic + '<meta name="robots" content="noindex,nofollow">';
  const graph: object[] = [{
    '@type': 'WebSite', '@id': origin + '/#website', name: 'QR it', url: origin + '/',
  }];
  if (page.preset) graph.push({
    '@type': 'WebApplication', name: page.name, url, operatingSystem: 'Any',
    applicationCategory: 'UtilitiesApplication', isAccessibleForFree: true,
  });
  if (page.path !== '/') graph.push({
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'QR it', item: origin + '/' },
      { '@type': 'ListItem', position: 2, name: page.name, item: url },
    ],
  });
  const json = JSON.stringify({ '@context': 'https://schema.org', '@graph': graph }).replaceAll('<', '\\u003c');
  return `${basic}
    <link rel="canonical" href="${url}">
    <meta property="og:type" content="${page.path.startsWith('/guides/') ? 'article' : 'website'}">
    <meta property="og:title" content="${escape(page.title)}">
    <meta property="og:description" content="${escape(page.description)}">
    <meta property="og:url" content="${url}">
    <meta property="og:image" content="${origin}/logo-icon.png">
    <meta property="og:image:width" content="512">
    <meta property="og:image:height" content="512">
    <meta property="og:image:alt" content="QR it logo">
    <meta name="twitter:card" content="summary">
    <script type="application/ld+json">${json}</script>`;
}

function links(list: Page[]) {
  return list.map(p => `<a href="${p.path}">${escape(p.name)}</a>`).join('');
}

function copy(page: Page) {
  const content = page.sections.map(([heading, body]) =>
    `<section><h2>${escape(heading)}</h2><p>${escape(body)}</p></section>`).join('');
  if (!page.preset) return `<article class="reading glass-card">${content}
    ${page.path === '/support' ? '<a href="https://github.com/mirislam/qrit/issues">Open the public issue tracker</a>' : ''}
    <a href="/">Open the generator →</a></article>`;
  return `<div class="help-grid">
      <section><h2>How to make your QR code</h2>
        <ol><li>Enter your information and check the preview.</li>
        <li>Choose colors and an optional logo. Leave the clear border intact.</li>
        <li>Download a PNG or SVG, then scan the finished file to check it.</li></ol>
      </section>
      ${content}
      <section><h2>Is this a static QR code?</h2><p>Yes. Your information is encoded directly in the image. Saving a copy to your account does not make its content editable.</p>
        <a href="/guides/static-vs-dynamic-qr-codes">Compare static and dynamic codes →</a></section>
    </div>`;
}

export function render(template: string, page: Page, origin: string) {
  const editor = page.preset || page.account;
  const heading = `<div class="intro"><h1>${escape(page.name)}</h1><p>${escape(page.intro)}</p></div>`;
  const body = `<div id="site-header">
      <header class="plain-header">
        <a class="wordmark" href="/"><img src="/logo-icon.png" width="40" height="40" alt="">QR it</a>
        <a href="#tools">QR tools</a><a href="#guides">Guides</a><a href="/app/saved">Saved codes</a>
      </header>
    </div>
    <main class="site-main${editor ? '' : ' article-page'}">
      ${page.account ? '' : heading}
      ${editor ? `<div id="root" data-preset="${page.preset ?? ''}" data-account="${page.account ?? ''}">
        ${page.account ? heading : ''}<noscript>Enable JavaScript for the interactive editor and account tools.</noscript>
      </div>` : ''}
      <div class="public-details">
        ${page.account ? '' : copy(page)}
        <section class="directory" id="tools"><h2>QR tools</h2>${links(tools)}</section>
        <section class="directory" id="guides"><h2>Guides</h2>${links(guides)}</section>
      </div>
    </main>
    <footer class="site-footer"><a href="/">QR it</a>${links(information)}</footer>`;
  return template.replace('<!--site-head-->', () => head(page, origin)).replace('<!--site-page-->', () => body);
}
