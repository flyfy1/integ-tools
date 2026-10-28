import test from "node:test"; import assert from "node:assert/strict"; import { readFile,stat } from "node:fs/promises";import { tools } from "../src/tools.ts";import { locales,copy } from "../src/i18n.ts";import { calculators,getCalculator } from "../src/calculators.ts";import { getDeveloperEngine } from "../src/engines/registry.ts";import { translateField,translateResultValue } from "../src/toolLocales.ts";
test("generates a standalone route for every localized tool",async()=>{const xml=await readFile("dist/sitemap.xml","utf8");const count=(xml.match(/<url>/g)||[]).length;assert.equal(count,(tools.length+1)*locales.length);for(const l of locales){for(const tool of tools){const route=`/${l}/${tool.slug}/`;const h=await readFile(`dist${route}index.html`,"utf8");assert.match(h,new RegExp(`lang="${l}"`));assert.match(h,new RegExp(`<link rel="canonical" href="https://tools\\.integ\\.life${route}"`));for(const alternate of locales)assert.match(h,new RegExp(`hreflang="${alternate}"`));assert.ok(xml.includes(`<loc>https://tools.integ.life${route}</loc>`),`${route} missing from sitemap`)}const h=await readFile(`dist/${l}/json-formatter/index.html`,"utf8");assert.match(h,/FAQPage/);assert.match(h,/BreadcrumbList/);assert.match(h,/hreflang="x-default"/)}await stat("dist/CNAME");await stat("dist/.nojekyll")});
test("SEO files target production domain",async()=>{assert.match(await readFile("dist/robots.txt","utf8"),/https:\/\/tools\.integ\.life\/sitemap\.xml/);assert.equal((await readFile("dist/CNAME","utf8")).trim(),"tools.integ.life")});
test("localized tool pages load shared comments",async()=>{const html=await readFile("dist/en/json-formatter/index.html","utf8");assert.match(html,/https:\/\/discuss\.integ\.life\/sdk\/v1\/comments\.js/);const source=await readFile("src/App.tsx","utf8");assert.match(source,/pk_tools_web_v1_9c2f6d/);assert.match(source,/comments\.setAttribute\("resource",`tool:\$\{slug\}`\)/)});
test("every registered tool has an implementation",()=>{for(const tool of tools){if(tool.category==="finance")assert.ok(getCalculator(tool.kind),`${tool.slug} is missing a calculator`);else assert.ok(getDeveloperEngine(tool.kind)||tool.kind.startsWith("codex-")||["json","yaml","csv","base64","url","html","unicode","jwt","hash","uuid","password","regex","diff","case","lines","timestamp","timezone","cron","chmod","color","pxrem","curl","headers","datauri","qrcode","component-scanner","slug","wordcount"].includes(tool.kind),`${tool.slug} is missing an engine`)}});
test("new high-intent tools return useful results",async()=>{assert.match(await getDeveloperEngine("json-typescript").run({input:'{"id":1}',secondary:"User",option:""}),/export type User/);assert.match(await getDeveloperEngine("subnet").run({input:"192.168.1.10\/24",secondary:"",option:""}),/192\.168\.1\.255/);assert.match(getCalculator("percentage").calculate({oldValue:80,newValue:100})[1].value,/25%/)})
test("calculator interfaces do not fall back to English",()=>{const labels=new Set;for(const definition of Object.values(calculators)){const values=Object.fromEntries(definition.fields.map(field=>[field.key,field.defaultValue]));for(const field of definition.fields)labels.add(field.label);for(const result of definition.calculate(values))labels.add(result.label)}const accepted=new Set(["CAGR","Runway","Leverage","Margin","Markup"]);for(const locale of locales.filter(locale=>locale!=="en"))for(const label of labels)if(!accepted.has(label))assert.notEqual(translateField(label,locale),label,`${locale} missing: ${label}`);for(const locale of locales.filter(locale=>locale!=="en")){assert.notEqual(translateResultValue("Increase",locale),"Increase");assert.notEqual(translateResultValue("18 months",locale),"18 months");assert.notEqual(translateResultValue("4y 2m",locale),"4y 2m")}})

test("catalogs are readable and navigable before JavaScript runs",async()=>{
  for(const locale of locales){
    const html=await readFile(`dist/${locale}/index.html`,"utf8");
    const dom=new (await import("jsdom")).JSDOM(html);
    const main=dom.window.document.querySelector("#root main");
    assert.ok(main,`Missing initial catalog for ${locale}`);
    assert.equal(main.querySelectorAll("article").length,tools.length);
    assert.equal(main.querySelectorAll('.category-icon svg[aria-hidden="true"]').length,tools.length);
    assert.equal(main.querySelectorAll('.tool-link svg[data-icon="arrow"]').length,tools.length);
    assert.equal(main.querySelectorAll('.trust-column svg[aria-hidden="true"]').length,3);
    assert.equal(main.querySelector('.hero-art').getAttribute('alt'),'');
    assert.ok((await stat('dist/tools-hero.webp')).size <= 120 * 1024);
    for(const tool of tools) assert.ok(main.querySelector(`a[href="/${locale}/${tool.slug}/"]`),`Missing ${locale}/${tool.slug}`);
    for(const language of locales) assert.ok(main.querySelector(`nav a[href="/${language}/"]`));
    assert.ok(!main.closest("noscript"),"Catalog must be present before JS starts");
    dom.window.close();
  }
  const root=await readFile("dist/index.html","utf8");
  assert.match(root,/data-static-catalog="en"/);
  assert.match(root,/href="\/en\/json-formatter\/"/);
});


test("AI Cost Lab notices appear only on the three billing tools in every built locale",async()=>{
  const { JSDOM } = await import("jsdom");
  const aiSlugs = ["codex-plan-cost", "codex-reset-timer", "codex-credit-estimator"];
  assert.deepEqual(tools.filter(tool=>tool.category==="ai").map(tool=>tool.slug),aiSlugs);
  for(const locale of locales){
    const catalog = new JSDOM(await readFile(`dist/${locale}/index.html`,"utf8"));
    try {
      for(const tool of tools){
        const card = catalog.window.document.querySelector(`article a[href="/${locale}/${tool.slug}/"]`).closest("article");
        const isAi = aiSlugs.includes(tool.slug);
        assert.equal(card.querySelector(".time-sensitive")?.textContent ?? null,isAi ? copy[locale].timeSensitive : null);
        if(isAi) assert.equal(card.querySelector(".category").textContent,copy[locale].ai);
        const html = await readFile(`dist/${locale}/${tool.slug}/index.html`,"utf8");
        const page = new JSDOM(html);
        try {
          assert.equal(page.window.document.querySelector(".time-sensitive")?.textContent ?? null,isAi ? copy[locale].timeSensitive : null);
          if(isAi) assert.equal(page.window.document.querySelector(".category").textContent,copy[locale].ai);
        } finally { page.window.close(); }
      }
    } finally { catalog.window.close(); }
  }
});
test("unicode escape round-trips and stays JSON-valid",async()=>{const {unicodeEscape,unicodeUnescape}=await import("../src/engines/developer.ts");const sample="Hello 世界 مرحبا 😀";const enc=unicodeEscape(sample);assert.equal(unicodeUnescape(enc),sample);assert.equal(JSON.parse('"'+enc+'"'),sample);assert.equal(unicodeUnescape("\\u{1F600}"),"😀");assert.doesNotThrow(()=>unicodeUnescape("C:\\\\x"));assert.equal(unicodeUnescape("\\\\u0041"),"\\u0041");assert.throws(()=>unicodeUnescape("\\u{110000}"));const engine=getDeveloperEngine("unicode");assert.equal(await engine.run({input:await engine.run({input:engine.example,secondary:"",option:"encode"}),secondary:"",option:"decode"}),engine.example)});
test("redactor masks JWTs, API keys and padded Bearer tokens",async()=>{const {redactPii}=await import("../src/engines/developer.ts");const out=redactPii("jwt eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxIn0.abc123 key sk-proj-AbCdEf0123456789abcdef ghp_0123456789abcdefghijABCDEFGHIJ012345 AKIAIOSFODNN7EXAMPLE xoxb-1234567890-abcdef AIza"+"A".repeat(35)+" ada@example.com 192.168.1.10");for(const leak of ["eyJ","sk-proj-","ghp_","AKIA","xoxb-","AIza","ada@","192.168"])assert.ok(!out.includes(leak),`${leak} leaked: ${out}`);assert.equal(redactPii("Bearer abc.def=="),"Bearer [REDACTED]");const plain="The quick brown fox visited the sky-high market in 2026.";assert.equal(redactPii(plain),plain)});
test("color contrast accepts #rgb and rejects invalid colors",async()=>{const {colorContrast}=await import("../src/engines/developer.ts");assert.match(colorContrast("#fff","#000"),/Contrast: 21\.00:1/);assert.equal(colorContrast("#111827","#ffffff"),"RGB: 17, 24, 39\nContrast: 17.74:1\nWCAG AA normal text: Pass\nWCAG AA large text: Pass");assert.throws(()=>colorContrast("zzz","#fff"),/#rgb or #rrggbb/);const engine=getDeveloperEngine("color");assert.match(await engine.run({input:engine.example,secondary:engine.secondaryExample,option:""}),/17\.74:1/)});
