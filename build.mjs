// Build step for Vercel: pre-renders every page into its own HTML file so Google
// can index each one at a real URL (/seo, /pricing, ...). The browser still runs the
// same script afterwards, so the site behaves exactly as before.
// Run locally with: node build.mjs   (output goes to ./dist)
import fs from 'fs';
import path from 'path';
import vm from 'vm';
import crypto from 'crypto';

const OUT = 'dist';
const SITE = 'https://www.redchairmarketing.ca';
const src = fs.readFileSync('index.html', 'utf8');

// Pull the page templates (P), titles (T), descriptions (D) and routes (RT) out of the inline script.
const script = [...src.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1]).find(s => s.includes('const P='));
const defs = script.slice(0, script.indexOf('const pathKey='));
const { P, T, D, RT, I, BP, PK, fullT } = vm.runInNewContext(defs + ';({P,T,D,RT,I,BP,PK,fullT})', {
  matchMedia: () => ({ matches: false }), document: {}, window: {}, location: { hash: '', pathname: '/' }, navigator: {},
});

const APP = 'app.' + crypto.createHash('sha1').update(script).digest('hex').slice(0, 10) + '.js';
const esc = s => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
const title = k => fullT(k);
const NAMES = { seo: 'SEO', website: 'Website development', social: 'Social media management', ecommerce: 'E-commerce management', content: 'Content creation', merchandise: 'Merchandise', work: 'Our work', about: 'About us', pricing: 'Pricing', blog: 'Blog', privacy: 'Privacy policy', cookies: 'Cookie policy', whistler: 'Whistler', squamish: 'Squamish', vancouver: 'Vancouver' };
const CITIES = { whistler: 'Whistler', squamish: 'Squamish', vancouver: 'Vancouver' };
const SERVICES = ['seo', 'website', 'social', 'ecommerce', 'content', 'merchandise'];

function page(k, { notFound = false } = {}) {
  let h = src;
  const url = SITE + RT[k];
  const t = notFound ? 'Page not found | Red Chair Marketing' : title(k);
  const d = D[k] || D.home;
  const set = (re, val) => { if (!re.test(h)) throw new Error('head tag missing: ' + re); h = h.replace(re, val); };
  set(/<title>[\s\S]*?<\/title>/, `<title>${esc(t)}</title>`);
  set(/<meta name="description" content="[^"]*">/, `<meta name="description" content="${esc(d)}">`);
  set(/<link rel="canonical" href="[^"]*">/, notFound ? '' : `<link rel="canonical" href="${url}">`);
  set(/<meta property="og:url" content="[^"]*">/, `<meta property="og:url" content="${url}">`);
  set(/<meta property="og:title" content="[^"]*">/, `<meta property="og:title" content="${esc(t)}">`);
  set(/<meta property="og:description" content="[^"]*">/, `<meta property="og:description" content="${esc(d)}">`);
  set(/<meta name="twitter:title" content="[^"]*">/, `<meta name="twitter:title" content="${esc(t)}">`);
  set(/<meta name="twitter:description" content="[^"]*">/, `<meta name="twitter:description" content="${esc(d)}">`);
  if (notFound) set(/<meta name="robots" content="[^"]*">/, '<meta name="robots" content="noindex">');

  // Extra structured data per page: breadcrumbs, plus a Service entry on service pages.
  const extra = [];
  const post = BP && BP[k];
  if (k !== 'home' && !notFound && post) {
    const img = `https://images.unsplash.com/${post.img}?w=1200&h=630&fit=crop&auto=format&q=80`;
    const pub = post.date + 'T09:00:00-07:00';
    extra.push({ '@type': 'BreadcrumbList', itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Home', item: SITE + '/' },
      { '@type': 'ListItem', position: 2, name: 'Blog', item: SITE + '/blog' },
      { '@type': 'ListItem', position: 3, name: post.short, item: url }] });
    extra.push({ '@type': 'BlogPosting', '@id': url + '#article', headline: post.title, description: d, image: img, datePublished: pub, dateModified: pub,
      author: { '@type': 'Organization', name: 'Red Chair Marketing team', url: SITE + '/about' }, publisher: { '@id': SITE + '/#organization' },
      mainEntityOfPage: url, articleSection: post.tag, inLanguage: 'en-CA' });
    set(/<meta property="og:type" content="[^"]*">/, '<meta property="og:type" content="article">');
    set(/<meta property="og:image" content="[^"]*">/, `<meta property="og:image" content="${esc(img)}">`);
    set(/<meta name="twitter:image" content="[^"]*">/, `<meta name="twitter:image" content="${esc(img)}">`);
    set(/<meta property="og:image:alt" content="[^"]*">/, `<meta property="og:image:alt" content="${esc(post.alt)}">`);
    h = h.replace('</head>', `<meta property="article:published_time" content="${pub}">\n<meta property="article:section" content="${esc(post.tag)}">\n<link rel="preconnect" href="https://images.unsplash.com" crossorigin>\n</head>`);
  } else if (k !== 'home' && !notFound) {
    extra.push({ '@type': 'BreadcrumbList', itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Home', item: SITE + '/' },
      { '@type': 'ListItem', position: 2, name: NAMES[k], item: url }] });
    extra.push({ '@type': k === 'blog' ? 'Blog' : 'WebPage', '@id': url + '#webpage', url, name: t, description: d, isPartOf: { '@id': SITE + '/#website' }, inLanguage: 'en-CA' });
  }
  if (k === 'blog' || post) h = h.replace('</head>', `<link rel="alternate" type="application/rss+xml" title="Red Chair Marketing blog" href="${SITE}/blog/feed.xml">\n</head>`);
  // Pricing page: package names and starting prices as structured data, read from the same list the page shows.
  if (k === 'pricing') {
    extra.push({ '@type': 'OfferCatalog', name: 'Monthly marketing packages', url, itemListElement: PK.map(([, name, desc, price]) => {
      const n = String(name).replace(/&amp;/g, '&'), v = String(price).replace(/[^0-9.]/g, '');
      return { '@type': 'Offer', name: n, url, seller: { '@id': SITE + '/#organization' }, itemOffered: { '@type': 'Service', name: n, description: String(desc).replace(/&amp;/g, '&') },
        priceSpecification: { '@type': 'UnitPriceSpecification', minPrice: v, priceCurrency: 'CAD', unitText: 'month' } };
    }) });
  }
  if (CITIES[k]) {
    extra.push({ '@type': 'Service', name: `Digital marketing in ${CITIES[k]}`, serviceType: 'Digital marketing', description: d, url,
      provider: { '@id': SITE + '/#organization' }, areaServed: { '@type': 'City', name: CITIES[k], containedInPlace: { '@type': 'AdministrativeArea', name: 'British Columbia' } } });
  }
  if (!notFound) {
    const qa = [...P[k]().matchAll(/<details><summary>([\s\S]*?)<\/summary><p>([\s\S]*?)<\/p><\/details>/g)]
      .map(m => [m[1], m[2]].map(s => s.replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').trim()));
    if (qa.length) extra.push({ '@type': 'FAQPage', '@id': url + '#faq', mainEntity: qa.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) });
  }
  if (SERVICES.includes(k)) {
    extra.push({ '@type': 'Service', name: NAMES[k], serviceType: NAMES[k], description: d, url,
      provider: { '@id': SITE + '/#organization' },
      areaServed: ['Vancouver', 'Whistler', 'Squamish'].map(n => ({ '@type': 'City', name: n })) });
  }
  if (extra.length) h = h.replace('</head>', `<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@graph': extra })}</script>\n</head>`);

  // Start downloading the hero photo before the page script runs.
  const heroKey = (P[k]().match(/<section class="hero[^>]*>[\s\S]*?src="([^"]+)"/) || [])[1];
  if (heroKey && heroKey.startsWith('/_vercel/image')) {
    const srcset = (P[k]().match(/<section class="hero[^>]*>[\s\S]*?srcset="([^"]+)"/) || [])[1];
    if (srcset) h = h.replace('</head>', `<link rel="preload" as="image" imagesrcset="${srcset}" imagesizes="100vw" fetchpriority="high">\n</head>`);
  }

  // Pre-render the page body.
  let body = P[k]();
  if (notFound) body = `<section style="padding:160px 0 120px"><div class="w"><h1>Page not found.</h1><p class="lead mut" style="margin-top:18px">The page you’re looking for has moved or doesn’t exist.</p><div class="bs" style="margin-top:28px"><a class="btn r" href="/">Go to the home page</a> <a class="btn o" href="/pricing">See pricing</a></div></div></section>`;
  set(/<main id="m">[\s\S]*?<\/main>/, notFound ? `<main id="m">${body}</main>` : `<main id="m" data-k="${k}">${body}</main>`);
  h = h.replace(`<script>${script}</script>`, `<script src="/${APP}"></script>`);
  return h;
}

fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT);
fs.writeFileSync(path.join(OUT, APP), script);

// Static files to publish (patches, build files and unused assets stay out).
const copy = ['theme.css', 'motion.css', 'sunday.css', 'consent.css', 'consent.js', 'motion.js', 'favicon.ico', 'favicon.svg', 'apple-touch-icon.png', 'icon-192.png', 'icon-512.png', 'og-image.jpg', 'robots.txt', 'llms.txt', 'site.webmanifest'];
for (const f of copy) if (fs.existsSync(f)) fs.copyFileSync(f, path.join(OUT, f));
if (fs.existsSync('assets')) fs.cpSync('assets', path.join(OUT, 'assets'), { recursive: true });

for (const k of Object.keys(RT)) {
  const file = k === 'home' ? 'index.html' : k === 'blog' ? 'blog/index.html' : RT[k].slice(1) + '.html';
  fs.mkdirSync(path.dirname(path.join(OUT, file)), { recursive: true });
  fs.writeFileSync(path.join(OUT, file), page(k));
}
fs.writeFileSync(path.join(OUT, '404.html'), page('home', { notFound: true }));

const today = new Date().toISOString().slice(0, 10);
const pri = k => k === 'privacy' || k === 'cookies' ? '0.3' : k === 'home' ? '1.0' : SERVICES.includes(k) || k === 'pricing' ? '0.8' : BP[k] ? '0.7' : '0.6';
const latest = Object.values(BP).map(p => p.date).sort().pop();
const lastmod = k => BP[k] ? BP[k].date : k === 'blog' ? latest : today;
fs.writeFileSync(path.join(OUT, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${Object.keys(RT).map(k => `  <url><loc>${SITE}${RT[k]}</loc><lastmod>${lastmod(k)}</lastmod><changefreq>monthly</changefreq><priority>${pri(k)}</priority></url>`).join('\n')}
</urlset>
`);
const rss = Object.entries(BP).sort((a, b) => b[1].date.localeCompare(a[1].date)).map(([k, p]) => `<item><title>${esc(p.title)}</title><link>${SITE}${RT[k]}</link><guid>${SITE}${RT[k]}</guid><pubDate>${new Date(p.date + 'T09:00:00-07:00').toUTCString()}</pubDate><category>${esc(p.tag)}</category><description>${esc(p.excerpt)}</description></item>`).join('');
fs.writeFileSync(path.join(OUT, 'blog', 'feed.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0"><channel><title>Red Chair Marketing blog</title><link>${SITE}/blog</link><description>Marketing insights for small businesses in Vancouver, Whistler and Squamish.</description><language>en-ca</language>${rss}</channel></rss>\n`);
console.log('Built', Object.keys(RT).length, 'pages + 404 into', OUT);
