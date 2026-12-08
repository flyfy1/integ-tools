// Push every URL in the live sitemap to IndexNow (Bing, Yandex, Seznam, ...).
// Run after a deploy is live: node scripts/indexnow.mjs
// The key file is published at https://tools.integ.life/<key>.txt by generate-pages.mjs.
import { readFile } from "node:fs/promises";

const host = "tools.integ.life";
const key = (await readFile(new URL("./indexnow.key", import.meta.url), "utf8")).trim();
const keyLocation = `https://${host}/${key}.txt`;
const live = await fetch(`${keyLocation}?v=${Date.now()}`);
if (!live.ok || (await live.text()).trim() !== key) throw new Error(`Key file not live at ${keyLocation} (${live.status})`);
const sitemap = await (await fetch(`https://${host}/sitemap.xml?v=${Date.now()}`)).text();
const urlList = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => m[1]);
if (!urlList.length) throw new Error("No URLs in sitemap");
const response = await fetch("https://api.indexnow.org/indexnow", { method: "POST", headers: { "content-type": "application/json; charset=utf-8" }, body: JSON.stringify({ host, key, keyLocation, urlList }) });
console.log(`IndexNow: ${urlList.length} URLs -> HTTP ${response.status} ${await response.text()}`);
