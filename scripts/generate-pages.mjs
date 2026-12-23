import { readFile, writeFile, mkdir, copyFile } from "node:fs/promises";
import { tools } from "../src/tools.ts";
import { locales, copy, homeMeta } from "../src/i18n.ts";
import { localizedDescription, localizedHow, localizedName } from "../src/toolLocales.ts";
import { exampleTitle, faqTitle, heroText, languageNames, languagesTitle, metaDescription, relatedTitle, startingValuesTitle, toolContent } from "../src/toolContent.ts";
import { introLocales, registerIntros } from "../src/localizedIntro.ts";

import { iconMarkup } from "../src/icons.ts";
import { articleHtml, faqItems } from "../src/llmVram/article.ts";
import { articleHtml as sheetArticle, faqItems as sheetFaq } from "../src/worksheets/article.ts";

// The VRAM calculator's explanation and FAQ are lazy in the app, so they are added to its static pages here.
const vramText=Object.fromEntries(await Promise.all(locales.map(async locale=>[locale,(await import(`../src/llmVram/text/${locale}.ts`)).default])));
const isVram=tool=>tool?.slug==="llm-vram-calculator";
// The same goes for the worksheet pages.
const sheetText=Object.fromEntries(await Promise.all(locales.map(async locale=>[locale,(await import(`../src/worksheets/text/${locale}.ts`)).default])));
const sheetKind={"name-tracing-generator":"names","cursive-worksheet-generator":"cursive"};
const pageFaq=(tool,locale)=>[...toolContent(tool,locale).faq,...(isVram(tool)?faqItems(vramText[locale]):[]),...(sheetKind[tool.slug]?sheetFaq(sheetText[locale],sheetKind[tool.slug]):[])];
const appCategory={finance:"FinanceApplication",teaching:"EducationalApplication"}, keywordEnd={finance:"online calculator",teaching:"printable worksheet maker"};

const base="https://tools.integ.life";
const template=await readFile("dist/index.html","utf8");
// Every locale's hero intro / meta description, so the static pages match what the client renders.
for(const locale of introLocales) registerIntros(locale,JSON.parse(await readFile(`src/localizedIntro.${locale}.json`,"utf8")));
const esc=s=>s.replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/"/g,"&quot;");
// The initial catalog remains readable until React mounts, including without JavaScript.
const aiNotice = (tool, locale) => tool.category === "ai" ? `<p class="note time-sensitive">${esc(copy[locale].timeSensitive)}</p>` : "";
const catalogMarkup = locale => `<main class="il-catalog-page" data-static-catalog="${locale}"><section class="hero"><div class="hero-copy"><h1>${esc(copy[locale].name)}</h1><p>${esc(copy[locale].intro)}</p><p>${tools.length} ${esc(copy[locale].toolCount)}</p><nav aria-label="${esc(copy[locale].language)}">${locales.map(l=>`<a href="/${l}/" lang="${l}">${languageNames[l]}</a>`).join(" · ")}</nav></div><img class="hero-art" src="/tools-hero.webp" width="900" height="600" alt="" fetchpriority="high"/></section><section class="catalog"><h2>${esc(copy[locale].browse)}</h2><div class="grid">${tools.map(tool=>`<article data-category="${tool.category}"><div class="card-category"><span class="category-icon">${iconMarkup(tool.category)}</span><span class="category">${esc(copy[locale][tool.category])}</span></div><h3>${esc(localizedName(tool,locale))}</h3><p>${esc(localizedDescription(tool,locale))}</p>${aiNotice(tool,locale)}<a class="tool-link" href="/${locale}/${tool.slug}/">${esc(copy[locale].open)}${iconMarkup("arrow")}</a></article>`).join("")}</div></section><section class="privacy"><div><p class="eyebrow">LOCAL-FIRST</p><h2>${esc(copy[locale].privacyTitle)}</h2><p>${esc(copy[locale].privacyBody)}</p></div><div class="trust-columns">${[["local",copy[locale].trustLocal],["account",copy[locale].noAccounts],["tracking",copy[locale].noTracking]].map(([icon,label])=>`<div class="trust-column">${iconMarkup(icon)}<strong>${esc(label)}</strong></div>`).join("")}</div></section></main>`;

// Tool pages get the same hero, about/how, steps and FAQ that ToolPage renders, inside #root:
// readable without JavaScript and replaced by React on mount (only the workbench is added then).
const toolMarkup = (tool, locale) => { const t=copy[locale], name=localizedName(tool,locale), guide=toolContent(tool,locale); return `<main class="il-tool-page" data-static-tool="${tool.slug}"><div class="breadcrumbs"><a href="/${locale}/">${esc(t.browse)}</a><span>/</span><span>${esc(name)}</span></div><section class="tool-hero"><p class="eyebrow"><span class="category">${esc(t[tool.category])}</span> · ${esc(t.local)}</p><h1>${esc(name)}</h1><p>${esc(heroText(tool,locale))}</p>${aiNotice(tool,locale)}</section><section class="explain">${guide.about?`<div><p class="eyebrow">${esc(t.about)}</p><h2>${esc(name)}</h2><p>${esc(guide.about)}</p></div>`:""}<div><p class="eyebrow">${esc(t.how)}</p>${guide.stepsFromHow?"":`<p>${esc(localizedHow(tool,locale))}</p>`}${guide.steps.length?`<ol class="tool-steps">${guide.steps.map(step=>`<li>${esc(step)}</li>`).join("")}</ol>`:""}${guide.example?`<p class="eyebrow">${esc(exampleTitle[locale])}</p><pre class="tool-example">${esc(guide.example)}</pre>`:""}${guide.exampleOutput?`<p class="eyebrow">${esc(t.output)}</p><pre class="tool-example tool-output">${esc(guide.exampleOutput)}</pre>`:""}${guide.startingRows?`<p class="eyebrow">${esc(startingValuesTitle[locale])}</p><p class="tool-sample-inputs">${guide.startingRows.inputs.map(row=>`${esc(row.label)}: ${esc(row.value)}`).join(" · ")}</p><ul class="tool-sample-results">${guide.startingRows.results.map(row=>`<li><span>${esc(row.label)}</span> <strong>${esc(row.value)}</strong></li>`).join("")}</ul>`:""}${tool.category==="finance"?`<p class="note">${esc(t.note)}</p>`:""}</div></section>${isVram(tool)?`<section class="vram-article">${articleHtml(vramText[locale])}</section>`:""}${sheetKind[tool.slug]?`<section class="ws-article">${sheetArticle(sheetText[locale],sheetKind[tool.slug],locale)}</section>`:""}<section class="tool-faq"><h2>${esc(faqTitle[locale])}</h2>${pageFaq(tool,locale).map(item=>`<div><h3>${esc(item.q)}</h3><p>${esc(item.a)}</p></div>`).join("")}</section><section class="tool-related"><h2>${esc(relatedTitle[locale])}</h2><ul>${guide.related.map(other=>`<li><a href="/${locale}/${other.slug}/">${esc(localizedName(other,locale))}</a></li>`).join("")}</ul><p class="tool-languages">${esc(languagesTitle[locale])}: ${locales.filter(l=>l!==locale).map(l=>`<a href="/${l}/${tool.slug}/" lang="${l}" hreflang="${l}">${languageNames[l]}</a>`).join(" · ")}</p></section></main>`; };

const pages=[];
const modified=new Date().toISOString().slice(0,10);
for(const locale of locales){
 for(const tool of [null,...tools]){
  const slug=tool?.slug||""; const path=`/${locale}/${slug}`.replace(/\/$/,"")+"/"; pages.push(path);
  const name=tool?localizedName(tool,locale):copy[locale].name;
  const desc=tool?metaDescription(tool,locale):homeMeta[locale].desc; const title=tool?`${name} — ${copy[locale].name}`:homeMeta[locale].title; const ogTitle=tool?name:homeMeta[locale].title; const canonical=base+path;
  const alternates=locales.map(l=>`<link rel="alternate" hreflang="${l}" href="${base}/${l}/${slug?slug+"/":""}" />`).join("\n    ");
  const keywords=tool?[tool.name,...tool.keywords,keywordEnd[tool.category]??"online developer tool","free","browser-based"].join(", "):"online tools, developer tools, financial calculators, browser utilities";
  const faq=tool?pageFaq(tool,locale).map(item=>({"@type":"Question",name:item.q,acceptedAnswer:{"@type":"Answer",text:item.a}})):[];
  const graph=[{"@type":tool?"WebApplication":"WebSite","@id":`${canonical}#app`,name,description:desc,url:canonical,inLanguage:locale,dateModified:modified,applicationCategory:appCategory[tool?.category]??"DeveloperApplication",operatingSystem:"Any",browserRequirements:"Requires JavaScript",keywords,offers:{"@type":"Offer",price:"0",priceCurrency:"USD"}},...(tool?[{"@type":"BreadcrumbList",itemListElement:[{"@type":"ListItem",position:1,name:copy[locale].name,item:`${base}/${locale}/`},{"@type":"ListItem",position:2,name,item:canonical}]},{"@type":"FAQPage",mainEntity:faq}]:[])];
  const schema={"@context":"https://schema.org","@graph":graph};
  let html=template.replace(/<html lang="en">/,`<html lang="${locale}" dir="${locale==="ar"?"rtl":"ltr"}">`).replace(/<title>.*?<\/title>/,`<title>${esc(title)}</title>`).replace(/<meta name="description" content="[^"]*" \/>/,`<meta name="description" content="${esc(desc)}" />\n    <meta name="keywords" content="${esc(keywords)}" />`).replace(/<link rel="canonical" href="[^"]*" \/>/,`<link rel="canonical" href="${canonical}" />`).replace(/<link rel="alternate"[\s\S]*?<link rel="alternate" hreflang="id"[^>]*\/>/,`${alternates}\n    <link rel="alternate" hreflang="x-default" href="${base}/en/${slug?slug+"/":""}" />`).replace(/<meta property="og:title" content="[^"]*" \/>/,`<meta property="og:title" content="${esc(ogTitle)}" />`).replace(/<meta property="og:description" content="[^"]*" \/>/,`<meta property="og:description" content="${esc(desc)}" />`).replace(/<meta name="twitter:title" content="[^"]*" \/>/,`<meta name="twitter:title" content="${esc(ogTitle)}" />`).replace(/<meta name="twitter:description" content="[^"]*" \/>/,`<meta name="twitter:description" content="${esc(desc)}" />`).replace("</head>",`<meta property="og:url" content="${canonical}" />\n    <script type="application/ld+json">${JSON.stringify(schema).replace(/</g,"\\u003c")}</script>\n  </head>`).replace('<div id="root"></div>',`<div id="root">${tool ? toolMarkup(tool,locale) : catalogMarkup(locale)}</div>`);
  const dir=`dist${path}`; await mkdir(dir,{recursive:true}); await writeFile(dir+"index.html",html);
 }
}
// The root page is the same English catalog as /en/. Its canonical points at /en/ (the URL that
// hreflang, x-default, the sitemap and every internal link use), so the two are not duplicates.
const rootSchema={"@context":"https://schema.org","@type":"WebSite",name:copy.en.name,url:`${base}/en/`,description:homeMeta.en.desc,inLanguage:locales,publisher:{"@type":"Organization",name:"Integ Life",url:"https://integ.life/"}};
await writeFile("dist/index.html", template.replace(/<link rel="canonical" href="[^"]*" \/>/,`<link rel="canonical" href="${base}/en/" />`).replace("</head>",`<script type="application/ld+json">${JSON.stringify(rootSchema).replace(/</g,"\\u003c")}</script>\n  </head>`).replace('<div id="root"></div>', `<div id="root">${catalogMarkup("en")}</div>`));
await writeFile("dist/sitemap.xml",`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${pages.map(p=>`<url><loc>${base}${p}</loc><lastmod>${modified}</lastmod><changefreq>monthly</changefreq><priority>${/^\/[a-z]{2}\/$/.test(p)?"1.0":"0.8"}</priority></url>`).join("")}</urlset>`);
await writeFile("dist/robots.txt", await readFile("public/robots.txt","utf8"));
// llms.txt: a plain summary of the site and every tool (English names; localized roots listed).
const toolLine = tool => `- [${localizedName(tool,"en")}](${base}/en/${tool.slug}/): ${localizedDescription(tool,"en")}`;
await writeFile("dist/llms.txt",`# ${copy.en.name}\n\n> ${homeMeta.en.desc}\n\n${copy.en.privacyBody} Free, no account. Interface in ${locales.length} languages: ${locales.map(l=>`[${languageNames[l]}](${base}/${l}/)`).join(", ")}.\n\n${["developer","finance","teaching","ai"].map(cat=>`## ${copy.en[cat]}\n\n${tools.filter(tool=>tool.category===cat).map(toolLine).join("\n")}`).join("\n\n")}\n\n## More\n\n- [Sitemap](${base}/sitemap.xml): all ${pages.length} localized pages\n`);
// IndexNow key file (public by design); scripts/indexnow.mjs pushes the sitemap URLs after a deploy.
const indexNowKey=(await readFile("scripts/indexnow.key","utf8")).trim();
await writeFile(`dist/${indexNowKey}.txt`,indexNowKey);
await writeFile("dist/CNAME","tools.integ.life\n"); await writeFile("dist/.nojekyll","");
await writeFile("dist/404.html",template.replace("</head>",`<script>sessionStorage.redirect=location.pathname;location.replace('/en/')</script></head>`));
try{await copyFile("public/og.png","dist/og.png")}catch{}
console.log(`Generated ${pages.length} localized pages`);
