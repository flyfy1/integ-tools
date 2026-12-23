import { useEffect, useMemo, useRef, useState } from "react";
import { FamilyBar } from "@integ-life/ui";
import { feedbackText, openFeedback } from "./feedback";
import { toolUse } from "./analytics";
import { copy, homeMeta, locales, optionLabel, sisterTitle, sisters, type Locale } from "./i18n";
import { tools, findTool, type Tool } from "./tools";
import { csv, digest, escapeHtml, fromBase64, toBase64, unescapeHtml, uuid, yaml } from "./algorithms";
import { localizedAbout, localizedDescription, localizedHow, localizedName, translateField, translateResultValue } from "./toolLocales";
import { Calculator } from "./calculatorForm";
import { getDeveloperEngine } from "./engines/registry";
import { CodexTool } from "./codexTools";
import { QrCodeTool } from "./qrCodeTool";
import { ImageEditor } from "./imageEditor/ImageEditor";
import { LlmVram, VRAM_SLUG } from "./llmVram/lazy";
import { Worksheet, WORKSHEETS } from "./worksheets/lazy";
import { iconPaths, type IconName } from "./icons";
import { ComponentScanner } from "./componentScanner";
import { dataTool } from "./dataTools";
import { polishedTools } from "./devkit";

import { devExamples as examples, devOptions as selects } from "./toolExamples";
import { exampleTitle, faqTitle, heroText, languageNames, languagesTitle, relatedTitle, startingValuesTitle, toolContent } from "./toolContent";
import { introsLoaded, loadIntros } from "./localizedIntro";

function pathParts(){ const p=location.pathname.split('/').filter(Boolean); const locale=(locales.includes(p[0] as Locale)?p[0]:"en") as Locale; return {locale,slug:p[1]}; }
function routeUrl(locale:Locale,slug?:string){return `/${locale}/${slug?`${slug}/`:""}`}
function nav(locale:Locale,slug?:string){ history.pushState({},"",routeUrl(locale,slug)); dispatchEvent(new PopStateEvent("popstate")); }
// The VRAM calculator keeps its settings in the query, so switching the language must not reset it.
function switchLocale(locale:Locale){ const {slug}=pathParts(); if(slug!==VRAM_SLUG)return nav(locale,slug); history.pushState({},"",routeUrl(locale,slug)+location.search); dispatchEvent(new PopStateEvent("popstate")); }
function localizeTool(tool:Tool,locale:Locale):Tool{return {...tool,name:localizedName(tool,locale),description:localizedDescription(tool,locale),about:localizedAbout(tool,locale),how:localizedHow(tool,locale)}}

export function App(){
 const [route,setRoute]=useState(pathParts());
 useEffect(()=>{ const f=()=>setRoute(pathParts()); addEventListener("popstate",f); return()=>removeEventListener("popstate",f); },[]);
 const t=copy[route.locale], tool=findTool(route.slug);
 useEffect(()=>{ document.documentElement.lang=route.locale; document.documentElement.dir=route.locale==="ar"?"rtl":"ltr"; },[route.locale]);
 // Tool intros are per-locale chunks (main.tsx loads the first one before rendering); re-render once a switched-to locale arrives.
 const [,setIntrosReady]=useState(0);
 useEffect(()=>{ if(introsLoaded(route.locale))return; let live=true; loadIntros(route.locale).then(()=>{ if(live)setIntrosReady(n=>n+1); },()=>{}); return()=>{live=false}; },[route.locale]);
 return <div className="app"><Header locale={route.locale} page={tool?.name??"Home page"}/>{tool?<ToolPage tool={tool} locale={route.locale}/>:<Home locale={route.locale}/>}<footer><b>{t.name}</b><span>{tool?.kind === "component-scanner" ? (route.locale === "zh" ? "扫描在本机处理；Debug 报告仅在你同意并提交后上传所选图片和诊断信息。" : "Scanning runs locally. Debug uploads your selected image and diagnostics only after consent and submission.") : t.privacyBody}</span><nav className="sister-row" aria-label={sisterTitle[route.locale]}><span>{sisterTitle[route.locale]}</span>{sisters.map(s=><a key={s.url} href={s.url}>{route.locale==="zh"?s.zh:s.en}</a>)}</nav><span>© {new Date().getFullYear()} integ.life</span></footer></div>
}
function Header({locale,page}:{locale:Locale,page:string}) {
 const t=copy[locale];
 return <FamilyBar product="tools" name={t.name} logo="/tools.svg" homeHref={routeUrl(locale)} onHome={()=>nav(locale)} locale={locale} status={t.local}
  actions={<FeedbackButton key={`${locale} ${page}`} item={page} locale={locale} className="header-feedback"/>}
  language={{value:locale,options:locales.map(l=>({value:l,label:languageLabels[l]})),onChange:l=>switchLocale(l as Locale)}} />;
}
const languageLabels:Record<Locale,string>={en:"English",zh:"中文",es:"Español",hi:"हिन्दी",ar:"العربية",ja:"日本語",id:"Bahasa Indonesia"};
function Icon({name}:{name:IconName}){return <svg className="line-icon" data-icon={name} viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">{iconPaths[name].map(d=><path key={d} d={d}/>)}</svg>}
function Home({locale}:{locale:Locale}){ const t=copy[locale], [q,setQ]=useState(""),[cat,setCat]=useState("all"); useEffect(()=>{document.title=homeMeta[locale].title},[locale]); const localized=tools.map(x=>localizeTool(x,locale));const shown=localized.filter(x=>(cat==="all"||x.category===cat)&&`${x.name} ${x.description} ${x.keywords}`.toLowerCase().includes(q.toLowerCase())); return <main className="il-catalog-page"><section className="hero"><div className="hero-copy"><p className="eyebrow">{t.privacy} · 100% CLIENT-SIDE</p><h1>{t.intro}</h1><p>{t.privacyBody}</p><div className="search"><span>⌕</span><input aria-label={t.search} value={q} onChange={e=>setQ(e.target.value)} placeholder={t.search}/><kbd>/</kbd></div><div className="trust"><span>✓ {t.local}</span><span>✓ {t.noUpload}</span><span>✓ {tools.length} {t.toolCount}</span></div></div><img className="hero-art" src="/tools-hero.webp" width="900" height="600" alt="" fetchPriority="high"/></section><section className="catalog"><div className="section-head"><div><p className="eyebrow">TOOL LIBRARY</p><h2>{t.popular}</h2></div><div className="filters">{(["all","developer","finance","teaching","ai"] as const).map(c=><button className={cat===c?"active":""} onClick={()=>setCat(c)} key={c}>{t[c]}</button>)}</div></div><div className="grid">{shown.map(x=><article key={x.slug} data-category={x.category}><div className="card-category"><span className="category-icon"><Icon name={x.category}/></span><span className="category">{t[x.category]}</span></div><h3>{x.name}</h3><p>{x.description}</p>{x.category==="ai"&&<p className="note time-sensitive">{t.timeSensitive}</p>}<a className="tool-link" href={routeUrl(locale,x.slug)} onClick={event=>{event.preventDefault();nav(locale,x.slug);}}>{t.open}<Icon name="arrow"/></a></article>)}</div>{!shown.length&&<p>{t.noResult}</p>}</section><Privacy locale={locale}/></main> }
function Privacy({locale}:{locale:Locale}){const t=copy[locale];return <section className="privacy"><div><p className="eyebrow">LOCAL-FIRST</p><h2>{t.privacyTitle}</h2><p>{t.privacyBody}</p></div><div className="trust-columns">{([['local',t.trustLocal],['account',t.noAccounts],['tracking',t.noTracking]] as const).map(([icon,label])=><div className="trust-column" key={icon}><Icon name={icon}/><strong>{label}</strong></div>)}</div></section>}


function ToolPage({tool,locale}:{tool:Tool,locale:Locale}){ const t=copy[locale],localized=localizeTool(tool,locale),guide=toolContent(tool,locale); useEffect(()=>{document.title=`${localized.name} — ${t.name}`},[localized.name,t.name]); return <main className="il-tool-page"><div className="breadcrumbs"><button onClick={()=>nav(locale)}>{t.browse}</button><span>/</span><span>{localized.name}</span></div><section className="tool-hero"><p className="eyebrow">{t[tool.category]} · {t.local}</p><h1>{localized.name}</h1><p>{heroText(tool,locale)}</p>{tool.category==="ai"&&<p className="note time-sensitive">{t.timeSensitive}</p>}</section><ToolBox tool={tool} locale={locale}/><ToolFeedback name={tool.name} locale={locale}/><section className="explain">{guide.about&&<div><p className="eyebrow">{t.about}</p><h2>{localized.name}</h2><p>{guide.about}</p></div>}<div><p className="eyebrow">{t.how}</p>{!guide.stepsFromHow&&<p>{localized.how}</p>}{guide.steps.length>0&&<ol className="tool-steps">{guide.steps.map(step=><li key={step}>{step}</li>)}</ol>}{guide.example&&<><p className="eyebrow">{exampleTitle[locale]}</p><pre className="tool-example">{guide.example}</pre></>}{guide.exampleOutput&&<><p className="eyebrow">{t.output}</p><pre className="tool-example tool-output">{guide.exampleOutput}</pre></>}{guide.startingRows&&<><p className="eyebrow">{startingValuesTitle[locale]}</p><p className="tool-sample-inputs">{guide.startingRows.inputs.map(row=>`${row.label}: ${row.value}`).join(" · ")}</p><ul className="tool-sample-results">{guide.startingRows.results.map(row=><li key={row.label}><span>{row.label}</span> <strong>{row.value}</strong></li>)}</ul></>}{tool.category==="finance"&&<p className="note">{t.note}</p>}</div></section>{tool.slug===VRAM_SLUG&&<LlmVram locale={locale} part="article"/>}{WORKSHEETS[tool.slug]&&<Worksheet slug={tool.slug} locale={locale} part="article"/>}<section className="tool-faq"><h2>{faqTitle[locale]}</h2>{guide.faq.map(item=><div key={item.q}><h3>{item.q}</h3><p>{item.a}</p></div>)}{tool.slug===VRAM_SLUG&&<LlmVram locale={locale} part="faq"/>}{WORKSHEETS[tool.slug]&&<Worksheet slug={tool.slug} locale={locale} part="faq"/>}</section><section className="tool-related"><h2>{relatedTitle[locale]}</h2><ul>{guide.related.map(other=><li key={other.slug}><a href={routeUrl(locale,other.slug)} onClick={event=>{event.preventDefault();nav(locale,other.slug);}}>{localizedName(other,locale)}</a></li>)}</ul><p className="tool-languages">{languagesTitle[locale]}: {locales.filter(l=>l!==locale).map((l,i)=><span key={l}>{i>0&&" · "}<a href={routeUrl(l,tool.slug)} lang={l} hrefLang={l} onClick={event=>{event.preventDefault();switchLocale(l);}}>{languageNames[l]}</a></span>)}</p></section><ToolComments slug={tool.slug} locale={locale}/></main> }

/** Under the tool as well as in the header, for someone who has just used it. */
function ToolFeedback({name,locale}:{name:string,locale:Locale}) {
 return <div className="tool-feedback"><p>{feedbackText[locale].ask}</p><FeedbackButton key={`${locale} ${name}`} item={name} locale={locale} className="il-control"/></div>;
}
function FeedbackButton({item,locale,className}:{item:string,locale:Locale,className:string}) {
 const [failed,setFailed]=useState(false), text=feedbackText[locale];
 return <button type="button" className={className} data-feedback={item} onClick={()=>{ setFailed(false); openFeedback(item,locale).catch(()=>setFailed(true)); }}>
  <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" aria-hidden="true"><path d="M4 5h16v11H10l-5 4v-4H4z"/></svg><span role="status">{failed?text.failed:text.button}</span></button>;
}

function ToolComments({slug,locale}:{slug:string,locale:Locale}) {
 const host=useRef<HTMLDivElement>(null);
 useEffect(()=>{
  // React 19 assigns custom-element properties, but the SDK's resource is
  // getter-only. Set attributes before connection so its initial load is correct.
  const comments=document.createElement("integ-comments");
  comments.setAttribute("project-key","pk_tools_web_v1_9c2f6d");
  comments.setAttribute("resource",`tool:${slug}`);
  comments.setAttribute("lang",locale);
  host.current?.append(comments);
  return()=>comments.remove();
 },[slug,locale]);
 return <div ref={host}/>;
}

function ToolBox({tool,locale}:{tool:Tool,locale:Locale}){
 const data=dataTool(tool.kind,locale); if(data)return data;
 const Polished=polishedTools[tool.kind]; if(Polished)return <Polished key={tool.kind} locale={locale}/>;
 if(tool.kind==="component-scanner")return <ComponentScanner locale={locale}/>; if(tool.kind==="qrcode")return <QrCodeTool locale={locale}/>; if(tool.kind==="image-editor")return <ImageEditor locale={locale}/>; if(tool.kind==="llm-vram")return <LlmVram locale={locale} part="tool"/>; if(tool.kind==="worksheet")return <Worksheet slug={tool.slug} locale={locale} part="tool"/>; if(tool.kind.startsWith("codex-"))return <CodexTool key={tool.kind} kind={tool.kind} locale={locale}/>; if(tool.category==="finance")return <Calculator key={tool.kind} kind={tool.kind} locale={locale}/>; return <DeveloperTool key={tool.kind} kind={tool.kind} locale={locale}/> }
function Actions({run,reset,locale}:{run:()=>void,reset:()=>void,locale:Locale}){const t=copy[locale];return <div className="actions"><button className="primary" onClick={()=>{toolUse();run()}}>{t.run}</button><button onClick={reset}>{t.reset}</button></div>}

function DeveloperTool({kind,locale}:{kind:string,locale:Locale}){
 const t=copy[locale],engine=getDeveloperEngine(kind),initialA=engine?.example||examples[kind]||"",initialB=engine?.secondaryExample||(kind==="diff"?"alpha\nbeta changed\ndelta":kind==="regex"?"The quick brown fox jumps over the lazy fox.":kind==="color"?"#ffffff":""),[a,setA]=useState(initialA),[b,setB]=useState(initialB),[out,setOut]=useState(""),[opt,setOpt]=useState(engine?.options?.[0]||(kind==="hash"?"SHA-256":kind==="regex"?"g":"format"));
 const run=async()=>{try{if(engine){setOut(await engine.run({input:a,secondary:b,option:opt}));return}let r=""; switch(kind){case"json":r=opt==="minify"?JSON.stringify(JSON.parse(a)):JSON.stringify(JSON.parse(a),null,2);break;case"yaml":r=yaml(JSON.parse(a));break;case"csv":r=csv(JSON.parse(a));break;case"base64":r=opt==="decode"?fromBase64(a):toBase64(a);break;case"url":r=opt==="decode"?decodeURIComponent(a):opt==="parse"?JSON.stringify(Object.fromEntries(new URL(a).searchParams),null,2):encodeURIComponent(a);break;case"html":r=opt==="decode"?unescapeHtml(a):escapeHtml(a);break;case"unicode":r=opt==="decode"?JSON.parse(`"${a.replace(/"/g,'\\"')}"`):[...a].map(c=>c.codePointAt(0)!>127?`\\u{${c.codePointAt(0)!.toString(16)}}`:c).join("");break;case"jwt":{const p=a.split('.');const dec=(x:string)=>JSON.parse(fromBase64(x));const payload=dec(p[1]);r=JSON.stringify({header:dec(p[0]),payload,expires:payload.exp?new Date(payload.exp*1000).toISOString():null,warning:"Decoded only — signature not verified."},null,2);break}case"hash":r=await digest(a,opt==="SHA-512"?"SHA-512":"SHA-256",opt==="HMAC"?b:undefined);break;case"uuid":r=Array.from({length:Math.min(50,Number(a)||5)},uuid).join("\n");break;case"password":{const chars="ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%&*";r=Array.from({length:Math.min(128,Number(a)||24)},()=>chars[crypto.getRandomValues(new Uint32Array(1))[0]%chars.length]).join("");break}case"regex":{const re=new RegExp(a,opt||"g");r=JSON.stringify([...b.matchAll(re)].map(m=>({match:m[0],index:m.index,groups:m.slice(1)})),null,2);break}case"diff":{const x=a.split('\n'),y=b.split('\n');r=[...x.filter(v=>!y.includes(v)).map(v=>`- ${v}`),...y.filter(v=>!x.includes(v)).map(v=>`+ ${v}`)].join('\n')||"No differences";break}case"case":{const w=a.trim().split(/[^\p{L}\p{N}]+/u).filter(Boolean);r=`camelCase: ${w[0]?.toLowerCase()||""}${w.slice(1).map(cap).join("")}\nsnake_case: ${w.map(x=>x.toLowerCase()).join('_')}\nkebab-case: ${w.map(x=>x.toLowerCase()).join('-')}\nPascalCase: ${w.map(cap).join('')}`;break}case"lines":r=[...new Set(a.split('\n').filter(Boolean))].sort().join('\n');break;case"timestamp":{const n=Number(a);const d=Number.isFinite(n)&&a.trim()?new Date(n*(n<1e12?1000:1)):new Date(0);r=`ISO: ${d.toISOString()}\nLocal: ${d.toLocaleString()}\nUnix: ${Math.floor(d.getTime()/1000)}`;break}case"timezone":{const d=new Date(a||0);r=["UTC","America/New_York","Europe/London","Asia/Singapore","Asia/Tokyo"].map(z=>`${z}: ${d.toLocaleString(undefined,{timeZone:z})}`).join('\n');break}case"cron":r=cronExplain(a);break;case"chmod":{const n=(a||"755").padStart(3,'0');r=n.split('').map(d=>{const v=+d;return `${v&4?'r':'-'}${v&2?'w':'-'}${v&1?'x':'-'}`}).join(' ');break}case"color":r=colorInfo(a,b||"#ffffff");break;case"pxrem":{const n=Number(a)||0,root=Number(b)||16;r=`${n}px = ${n/root}rem\n${n}rem = ${n*root}px`;break}case"curl":r=curlFetch(a);break;case"headers":r=JSON.stringify(Object.fromEntries(a.split('\n').map(x=>{const i=x.indexOf(':');return [x.slice(0,i).trim(),x.slice(i+1).trim()]})),null,2);break;case"datauri":r=`data:text/plain;charset=utf-8,${encodeURIComponent(a)}`;break;case"slug":r=a.normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim().replace(/[^\p{L}\p{N}]+/gu,'-').replace(/^-|-$/g,'');break;case"wordcount":r=`Words: ${a.trim()?a.trim().split(/\s+/).length:0}\nCharacters: ${a.length}\nLines: ${a.split('\n').length}\nReading time: ${Math.max(1,Math.ceil(a.trim().split(/\s+/).length/200))} min`;break;}setOut(r)}catch(e){setOut(`Error: ${(e as Error).message}`)}};
 const two=Boolean(engine?.secondaryExample)||["hash","regex","diff","color","pxrem"].includes(kind); const options=engine?.options||selects[kind];
 return <section className="workbench"><div className="work-head"><b>{t.local}</b><span>● {t.noUpload}</span></div>{options&&<select aria-label={optionLabel[locale]} value={opt} onChange={e=>setOpt(e.target.value)}>{options.map(x=><option key={x}>{x}</option>)}</select>}<div className={two?"editors two":"editors"}><label>{t.input}<textarea value={a} onChange={e=>setA(e.target.value)} spellCheck={false}/></label>{two&&<label>{engine?.secondaryLabel|| (kind==="hash"?"HMAC key":kind==="regex"?"Test text":kind==="color"?"Background":kind==="pxrem"?"Root px":"Version B")}<textarea value={b} onChange={e=>setB(e.target.value)}/></label>}<label>{t.output}<textarea readOnly value={out}/></label></div><Actions locale={locale} run={run} reset={()=>{setA(initialA);setB(initialB);setOut("")}}/><button className="copy" disabled={!out} onClick={()=>navigator.clipboard.writeText(out)}>{t.copy}</button>{kind==="jwt"&&<p className="note">Decode ≠ verify. Never trust an unverified token.</p>}</section>
}
const cap=(x:string)=>x?x[0].toUpperCase()+x.slice(1).toLowerCase():"";
function cronExplain(v:string){const known:Record<string,string>={"* * * * *":"Every minute","0 * * * *":"Every hour","0 0 * * *":"Every day at midnight","0 9 * * 1":"Every Monday at 09:00"};return known[v.trim()]||`Minute ${v.split(/\s+/)[0]||'*'}, hour ${v.split(/\s+/)[1]||'*'}, day ${v.split(/\s+/)[2]||'*'}, month ${v.split(/\s+/)[3]||'*'}, weekday ${v.split(/\s+/)[4]||'*'}`}
function colorInfo(fg:string,bg:string){const hex=(x:string)=>x.replace('#','');const rgb=(x:string)=>{const h=hex(x);return [0,2,4].map(i=>parseInt(h.slice(i,i+2),16))};const lum=(x:string)=>rgb(x).map(v=>v/255).map(v=>v<=.03928?v/12.92:((v+.055)/1.055)**2.4).reduce((s,v,i)=>s+v*[.2126,.7152,.0722][i],0);const [a,b]=[lum(fg),lum(bg)].sort((x,y)=>y-x);const ratio=(a+.05)/(b+.05);return `RGB: ${rgb(fg).join(', ')}\nContrast: ${ratio.toFixed(2)}:1\nWCAG AA normal text: ${ratio>=4.5?'Pass':'Fail'}`}
function curlFetch(v:string){const url=v.match(/https?:\/\/[^\s'"\\]+/)?.[0]||"https://example.com";const method=v.match(/(?:-X|--request)\s+(\w+)/)?.[1]||"GET";const body=v.match(/(?:-d|--data(?:-raw)?)\s+(['"])(.*?)\1/)?.[2];return `fetch(${JSON.stringify(url)}, {\n  method: ${JSON.stringify(method)},${body?`\n  body: ${JSON.stringify(body)},`:''}\n});`}

