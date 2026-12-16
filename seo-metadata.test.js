import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';
import { CONTENT_PATH, splitCrawlerContent } from './crawler-shell.js';

const indexSource = readFileSync(new URL('./index.html', import.meta.url), 'utf8');
const freePluginSource = readFileSync(new URL('./free-plugin-transition-options.html', import.meta.url), 'utf8');
const robotsSource = readFileSync(new URL('./public/robots.txt', import.meta.url), 'utf8');
const sitemapSource = readFileSync(new URL('./public/sitemap.xml', import.meta.url), 'utf8');
const headersSource = readFileSync(new URL('./public/_headers', import.meta.url), 'utf8');

const SEARCH_KEYWORDS = /서브컬[처쳐]|작곡|레슨|미디|게임|애니|제이팝|J-?POP|믹싱|마스터링|보컬|사운드|플러그인|lesson/i;

test('main page head only targets the brand name', () => {
    const head = indexSource.slice(0, indexSource.indexOf('</head>'));
    assert.match(head, /<title>오뮤스 OMUS \| 오타쿠 뮤직 스튜디오<\/title>/);
    assert.match(head, /<link rel="canonical" href="https:\/\/otakumusicstudio\.com\/">/);
    assert.match(head, /<meta name="robots" content="index, follow">/);
    assert.match(head, /"오뮤스"/);
    assert.doesNotMatch(head, /name="keywords"|FAQPage|"offers"/);
    assert.doesNotMatch(head, SEARCH_KEYWORDS);
});

test('built page keeps lesson copy out of the crawlable html', () => {
    const source = indexSource
        .replace(/<script type="module">[\s\S]*?<\/script>/, '')
        .replace(/src="\.\/main\.js[^"]*"/, 'src="/assets/main.js"');
    const { html, content } = splitCrawlerContent(source);

    assert.match(html, /<h1>오뮤스 OMUS \| 오타쿠 뮤직 스튜디오<\/h1>/);
    assert.doesNotMatch(html, SEARCH_KEYWORDS);
    assert.match(content, /^<div id="app"/);
    assert.match(content, /서브컬처 작곡 레슨/);
    assert.match(content, /id="teacher-modal-body"/);
});

test('free plugin page is excluded from search', () => {
    assert.match(freePluginSource, /<meta name="robots" content="noindex, nofollow">/);
    assert.doesNotMatch(freePluginSource, /og:title|ld\+json|name="description"/);
    // noindex는 크롤러가 페이지를 읽어야 적용되므로 robots.txt로 막으면 안 된다.
    assert.doesNotMatch(robotsSource, /free-plugin/);
    assert.doesNotMatch(sitemapSource, /free-plugin/);
});

test('robots blocks the split content while keeping the brand page crawlable', () => {
    assert.match(robotsSource, /Disallow: \/content\//);
    assert.match(robotsSource, /Disallow: \/api\//);
    assert.doesNotMatch(robotsSource, /Disallow: \/\s*$/m);
    assert.ok(CONTENT_PATH.startsWith('content/'));
    assert.match(sitemapSource, /<loc>https:\/\/otakumusicstudio\.com\/<\/loc>/);
});

test('html responses are served as utf-8 on cloudflare pages', () => {
    assert.match(headersSource, /\/\s*\n\s*Content-Type: text\/html; charset=utf-8/);
    assert.match(headersSource, /\/\*\.html\s*\n\s*Content-Type: text\/html; charset=utf-8/);
});

test('favicon image assets are available for browsers and search results', () => {
    assert.ok(statSync(new URL('./public/favicon.png', import.meta.url)).size > 0);
    assert.ok(statSync(new URL('./public/favicon-32.png', import.meta.url)).size > 0);
    assert.ok(statSync(new URL('./public/favicon-192.png', import.meta.url)).size > 0);
    assert.ok(statSync(new URL('./public/apple-touch-icon.png', import.meta.url)).size > 0);
});
