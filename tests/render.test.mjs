import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { build } from 'vite';
import react from '@vitejs/plugin-react';
import { JSDOM } from 'jsdom';
import { act, createElement } from 'react';
import { tools } from '../src/tools.ts';
import { getDeveloperEngine } from '../src/engines/registry.ts';
import { locales, copy } from '../src/i18n.ts';

await build({ configFile: false, plugins: [react()], logLevel: 'silent', build: { ssr: 'src/App.tsx', outDir: 'work/render-tests' } });
process.env.NODE_ENV = 'development';
const dom = new JSDOM('<div id="root"></div>', { url: 'https://tools.integ.life/en/' });
for (const key of ['window', 'document', 'location', 'history', 'localStorage', 'HTMLElement', 'PopStateEvent']) globalThis[key] = dom.window[key];
for (const key of ['addEventListener', 'removeEventListener', 'dispatchEvent']) globalThis[key] = dom.window[key].bind(dom.window);
globalThis.IS_REACT_ACT_ENVIRONMENT = true;
// The worksheet pages fetch their letters from the site itself.
const fetchOutside = globalThis.fetch;
globalThis.fetch = async (url, init) => (String(url).startsWith('/worksheet-fonts/') ? new Response(await readFile(`public${url}`)) : fetchOutside(url, init));
dom.window.Element.prototype.scrollIntoView = () => {}; // not in jsdom
// Match the production SDK: resource is getter-only and consumed on connection.
class IntegComments extends HTMLElement {
  get resource() { return this.getAttribute('resource') || location.pathname; }
  connectedCallback() { this.loadedResource = this.resource; this.loadedLanguage = this.lang; }
}
window.customElements.define('integ-comments', IntegComments);
const { createRoot } = await import('react-dom/client');
const { App } = await import('../work/render-tests/App.js');
// A tool's result: tools with a rich view mark it [data-output]; the rest use a read-only textarea.
const outputText = () => { const el = document.querySelector('[data-output]') || document.querySelector('textarea[readonly]'); return !el ? '' : el.tagName === 'TEXTAREA' ? el.value : el.textContent; };

async function navigate(path) {
  await act(async () => { history.pushState({}, '', path); dispatchEvent(new PopStateEvent('popstate')); });
}

test('all localized routes mount with the already-loaded comments SDK', async () => {
  const failures = [];
  const root = createRoot(document.getElementById('root'));
  try {
    await act(async () => root.render(createElement(App)));
    for (const locale of locales) {
      await navigate(`/${locale}/`);
      assert.equal(document.querySelectorAll('.catalog article').length, 69);
      assert.equal(document.querySelectorAll('.card-category svg[aria-hidden="true"]').length, 69);
      assert.equal(document.querySelectorAll('.trust-column svg[aria-hidden="true"]').length, 3);
      assert.equal(document.querySelector('.hero-art').getAttribute('alt'), '');
      const t = copy[locale];
      const aiTools = tools.filter(tool => tool.category === 'ai');
      assert.equal(aiTools.length, 3);
      for (const category of ['ai', 'developer', 'finance', 'all']) {
        const filter = [...document.querySelectorAll('.filters button')].find(button => button.textContent === t[category]);
        assert.ok(filter, `${locale}: missing ${category} filter`);
        await act(async () => filter.click());
        const expected = tools.filter(tool => category === 'all' || tool.category === category);
        const cards = [...document.querySelectorAll('.catalog article')];
        assert.equal(cards.length, expected.length);
        for (const [index, card] of cards.entries()) {
          const entry = expected[index];
          assert.equal(card.querySelector('.category').textContent, t[entry.category]);
          assert.equal(card.dataset.category, entry.category);
          assert.equal(card.querySelector('.category-icon svg').dataset.icon, entry.category);
          assert.ok(card.querySelector('.tool-link svg[data-icon="arrow"]'));
          assert.equal(card.querySelector('a').getAttribute('href'), `/${locale}/${entry.slug}/`);
          assert.equal(card.querySelector('.time-sensitive')?.textContent ?? null, entry.category === 'ai' ? t.timeSensitive : null);
        }
      }
      const search = document.querySelector('.search input');
      const setValue = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
      await act(async () => { setValue.call(search, 'zzzz-no-matching-tool'); search.dispatchEvent(new window.Event('input', { bubbles: true })); });
      assert.equal(document.querySelectorAll('.catalog article').length, 0);
      assert.equal(document.querySelector('.il-bar-actions .header-feedback').dataset.feedback, 'Home page');
      await act(async () => { setValue.call(search, ''); search.dispatchEvent(new window.Event('input', { bubbles: true })); });
      assert.equal(document.querySelectorAll('.catalog article').length, 69);
      for (const tool of tools) {
        await navigate(`/${locale}/${tool.slug}/`);
        assert.equal(document.querySelector('.tool-hero .time-sensitive')?.textContent ?? null, tool.category === 'ai' ? t.timeSensitive : null);
        assert.equal(document.querySelector('.tool-hero .eyebrow').textContent, `${t[tool.category]} · ${t.local}`);
        assert.ok(document.querySelector('.workbench'), `${locale}/${tool.slug}: missing workbench`);
        const comments = document.querySelector('integ-comments');
        assert.equal(comments.loadedResource, `tool:${tool.slug}`);
        assert.equal(comments.loadedLanguage, locale);
        // Feedback: in the header, seen without scrolling, and again right under the tool. Both name the tool.
        assert.deepEqual([...document.querySelectorAll('.il-bar-actions .header-feedback, .tool-feedback button')].map(el => el.dataset.feedback), [tool.name, tool.name]);
        if (tool.kind === 'component-scanner') {
          assert.ok(document.querySelector('video[playsinline]'));
          assert.equal(document.querySelectorAll('.scanner-bands select').length, 4);
          assert.equal(document.querySelector('.scanner-reading strong'), null);
          continue;
        }
        if (tool.kind === 'image-editor') {
          // No image yet: the drop zone with a file picker and the two samples.
          assert.ok(document.querySelector('.ie-empty input[type="file"]'), `${locale}/${tool.slug}: missing image picker`);
          assert.equal(document.querySelectorAll('.ie-samples button').length, 2);
          continue;
        }
        if (tool.kind === 'llm-vram') {
          // Lazy chunk: the default result, the explanation and the extra questions arrive together.
          for (let attempt = 0; !document.querySelector('.vram-article') && attempt < 80; attempt++) await act(async () => { await new Promise(resolve => setTimeout(resolve, 25)); });
          assert.match(outputText(), /RTX 4090.*34.*40|40.*34/s, `${locale}/${tool.slug}: default result`);
          assert.doesNotMatch(document.querySelector('.il-tool-page').textContent, /NaN|undefined|\{\w+\}/, `${locale}/${tool.slug}`);
          assert.ok(document.querySelectorAll('.tool-faq h3').length >= 5);
          // Open a model from the list: other direction, settings in the address, kept when the language changes.
          await act(async () => [...document.querySelectorAll('.vram-rows a')].at(-1).click());
          assert.match(location.search, /^\?mode=fit&model=/);
          assert.ok(document.querySelector('.vram-big'));
          const query = location.search, language = document.querySelector('.il-icon-slot--language select'), other = locale === 'zh' ? 'en' : 'zh';
          await act(async () => { language.value = other; language.dispatchEvent(new window.Event('change', { bubbles: true })); });
          assert.equal(location.pathname + location.search, `/${other}/${tool.slug}/${query}`);
          continue;
        }
        if (tool.kind === 'worksheet') {
          // Lazy chunk and letter data: a finished sheet is there without pressing anything.
          for (let attempt = 0; !document.querySelector('.ws-paper svg') && attempt < 200; attempt++) await act(async () => { await new Promise(resolve => setTimeout(resolve, 25)); });
          assert.ok(document.querySelectorAll('.ws-paper svg path').length > 10, `${locale}/${tool.slug}: sample sheet`);
          assert.doesNotMatch(document.querySelector('.il-tool-page').textContent, /NaN|undefined|\{\w+\}/, `${locale}/${tool.slug}`);
          assert.ok(document.querySelectorAll('.tool-faq h3').length >= 3);
          const box = document.getElementById('ws-text'), write = Object.getOwnPropertyDescriptor(window.HTMLTextAreaElement.prototype, 'value').set;
          await act(async () => { write.call(box, 'Ana 李'); box.dispatchEvent(new window.Event('input', { bubbles: true })); });
          assert.match(document.querySelector('.ws-warn').textContent, /李/);
          assert.doesNotMatch(location.href + JSON.stringify({ ...localStorage }), /Ana/);
          continue;
        }
        if (tool.kind === 'qrcode') {
          assert.ok(document.querySelector('.qr-code-preview'), `${locale}/${tool.slug}: missing QR preview`);
          assert.equal(document.querySelector('.qr-status strong').textContent.length > 0, true);
          continue;
        }
        if (locale === 'en' && !tool.kind.startsWith('codex-')) {
          const engine = getDeveloperEngine(tool.kind);
          if (engine) assert.equal((document.querySelector('[data-main-input]') || document.querySelector('textarea')).value, engine.example, `${tool.slug}: stale input`);
          const run = document.querySelector('.actions .primary');
          if (run) {
            await act(async () => run.click());
            // WebCrypto may complete after the click handler's first act flush.
            for (let attempt = 0; !outputText() && attempt < 40; attempt++) {
              await act(async () => { await new Promise(resolve => setTimeout(resolve, 25)); });
            }
            const output = outputText();
            if (!output || /Error:|NaN|undefined/.test(output)) failures.push(`${tool.slug}: ${output}`);
          } else if (document.querySelector('.workbench.dt')) {
            // Data & text tools update live: the example's output is already on screen.
            for (let attempt = 0; !outputText() && attempt < 40; attempt++) {
              await act(async () => { await new Promise(resolve => setTimeout(resolve, 25)); });
            }
            const output = outputText();
            if (!output || /Error:|NaN|undefined/.test(output)) failures.push(`${tool.slug}: ${output}`);
          } else {
            assert.ok(document.querySelector('.result strong'));
            assert.doesNotMatch(document.querySelector('.result').textContent, /NaN|undefined/);
          }
        }
      }
    }
    await navigate('/en/pii-redactor/');
    for (let attempt = 0; !outputText() && attempt < 40; attempt++) {
      await act(async () => { await new Promise(resolve => setTimeout(resolve, 25)); });
    }
    const output = outputText();
    assert.ok(output.length > 0);
    assert.doesNotMatch(output, /ada@example\.com|192\.168\.1\.10|Error:/);
    assert.deepEqual(failures, []);
    // Changing language on the same tool must reconnect with translated labels.
    await navigate('/zh/pii-redactor/');
    assert.equal(document.querySelector('integ-comments').loadedLanguage, 'zh');
    // Appearance is local presentation and must preserve the current tool output.
    const beforeAppearance = outputText();
    const appearance = document.querySelector('.il-family-bar .il-icon-slot--appearance select');
    await act(async () => { appearance.value = 'dark'; appearance.dispatchEvent(new window.Event('change', { bubbles: true })); });
    assert.equal(document.documentElement.dataset.integTheme, 'dark');
    assert.equal(localStorage.getItem('integ-ui.appearance'), 'dark');
    assert.equal(outputText(), beforeAppearance);
    // The exported uiVersion follows the package version (since 0.6.5).
    assert.equal(document.querySelector('[data-ui-version]').dataset.uiVersion, '0.8.2');
    // 0.8.0 shell: no account, so the bar's right side is language + appearance only (no Sign in, no avatar).
    const bar = document.querySelector('.il-family-bar');
    assert.equal(bar.hasAttribute('data-il-signed-in'), false);
    assert.equal(bar.querySelector('.il-signin, .il-avatar'), null);
    assert.equal(bar.querySelectorAll('.il-icon-slot--language').length, 1);
    // The shell's language select (not a host languageControl) switches locale and keeps the current tool.
    const language = bar.querySelector('.il-icon-slot--language select');
    assert.deepEqual([...language.options].map(o => o.value), ['en', 'zh', 'es', 'hi', 'ar', 'ja', 'id']);
    assert.equal(language.value, 'zh');
    await act(async () => { language.value = 'ja'; language.dispatchEvent(new window.Event('change', { bubbles: true })); });
    assert.equal(window.location.pathname, '/ja/pii-redactor/');
    assert.equal(document.querySelector('integ-comments').loadedLanguage, 'ja');
    await navigate('/zh/pii-redactor/');
    // The wordmark goes to the current locale's home, client-side (same document, catalog renders).
    const wordmark = document.querySelector('a.il-wordmark');
    assert.equal(wordmark.getAttribute('href'), '/zh/');
    await act(async () => wordmark.click());
    assert.equal(window.location.pathname, '/zh/');
    assert.ok(document.querySelector('.il-catalog-page'));
  } finally { await act(async () => root.unmount()); dom.window.close(); }
});
