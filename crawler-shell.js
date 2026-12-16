// 검색엔진에는 브랜드명만 노출하기 위한 빌드 단계.
// index.html의 crawler-hidden 구간을 robots.txt로 차단된 /content/ 파일로 옮기고,
// 방문자 브라우저에서는 그 파일을 불러와 원래 화면을 그대로 구성한다.
export const CONTENT_PATH = 'content/site-body.txt';

const HIDDEN_BLOCK = /[ \t]*<!-- crawler-hidden:start[^>]*-->([\s\S]*?)<!-- crawler-hidden:end -->/;
const ENTRY_SCRIPT = /<script type="module"[^>]*\ssrc="([^"]+)"[^>]*><\/script>/g;

const buildLoader = (entry) => `<script>
        (async () => {
            const shell = document.querySelector('[data-brand-shell]');
            try {
                const response = await fetch('/${CONTENT_PATH}');
                const html = response.ok ? await response.text() : '';
                if (!html.includes('id="app"')) throw new Error('content unavailable');
                shell.insertAdjacentHTML('beforebegin', html);
                shell.remove();
            } catch {
                document.querySelector('.intro-loader')?.classList.add('is-hidden');
                return;
            }
            await import('${entry}');
            if (location.hash.length > 1) {
                document.getElementById(decodeURIComponent(location.hash.slice(1)))?.scrollIntoView();
            }
        })();
    </script>`;

export const splitCrawlerContent = (html) => {
    const block = html.match(HIDDEN_BLOCK);
    const entries = [...html.matchAll(ENTRY_SCRIPT)];

    if (!block) throw new Error('index.html: crawler-hidden markers are missing');
    if (entries.length !== 1) throw new Error(`index.html: expected 1 entry script, found ${entries.length}`);
    if (/<script/i.test(block[1])) throw new Error('index.html: scripts inside crawler-hidden would not run');

    const [entryTag, entry] = entries[0];
    const shell = `    <main data-brand-shell>
        <h1>오뮤스 OMUS | 오타쿠 뮤직 스튜디오</h1>
    </main>
    ${buildLoader(entry)}`;

    return {
        content: block[1].trim(),
        html: html
            .replace(entryTag, () => `<link rel="modulepreload" crossorigin href="${entry}">
    <link rel="preload" href="/${CONTENT_PATH}" as="fetch" crossorigin>`)
            .replace(HIDDEN_BLOCK, () => shell)
    };
};

export const crawlerShellPlugin = () => ({
    name: 'crawler-shell',
    apply: 'build',
    enforce: 'post',
    generateBundle: {
        order: 'post',
        handler(_options, bundle) {
            const page = bundle['index.html'];
            if (!page) throw new Error('crawler-shell: index.html was not emitted');

            const { html, content } = splitCrawlerContent(String(page.source));
            page.source = html;
            this.emitFile({ type: 'asset', fileName: CONTENT_PATH, source: content });
        }
    }
});
