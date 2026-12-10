import { base32Decode, base32Encode, binaryToText, calculateSubnet, convertNumberBase, estimateDownloadTime, estimateTokens, lookupHttpStatus, lookupMimeType, markdownToHtml, parseQueryString, parseUserAgent, textToBinary, validateJsonLines } from "./developer.ts";
import { inferTypeScript, inspectJsonLines, parsePlain, queryJsonPath } from "../dataTools/jsonConvert.ts";
import { applyRedaction, findPii, minifyXml, placeholderText, prettySql, prettyXml } from "../dataTools/textTools.ts";

export type EngineInput = { input: string; secondary: string; option: string };
export type EngineDefinition = { example: string; secondaryExample?: string; options?: string[]; secondaryLabel?: string; run: (input: EngineInput) => string | Promise<string> };
const json = (value: unknown) => JSON.stringify(value, null, 2);

export const developerEngines: Record<string, EngineDefinition> = {
  "json-typescript": { example: '{"id":1,"name":"Ada","roles":["admin"],"projects":[{"id":7,"title":"Engine","due":"2026-12-31"},{"id":9,"title":"Notes","due":null,"archived":true}]}', secondaryExample: "ApiResponse", secondaryLabel: "Root type name", run: ({ input, secondary }) => { if (!/^[A-Za-z_$][\w$]*$/.test(secondary || "Root")) throw new Error("Root type name must be a valid TypeScript identifier."); return inferTypeScript(parsePlain(input), secondary || "Root"); } },
  jsonpath: { example: '{"users":[{"name":"Ada","age":36,"email":"ada@example.com","tags":["math","engines"]},{"name":"Lin","age":28,"email":"lin@example.com","tags":["design"]}],"total":2}', secondaryExample: "$.users[*].name", secondaryLabel: "JSONPath", run: ({ input, secondary }) => json(queryJsonPath(JSON.parse(input), secondary || "$").map(hit => hit.value)) },
  jsonl: { example: '{"messages":[{"role":"user","content":"Hello"},{"role":"assistant","content":"Hi! How can I help?"}]}\n{"messages":[{"role":"user","content":"2+2?"},{"role":"assistant","content":"4"}]}', run: ({ input }) => { const report = inspectJsonLines(input); validateJsonLines(input); return `${report.valid} valid JSON lines`; } },
  sql: { example: "select id,name from users where active=true order by name", run: ({ input }) => prettySql(input) },
  xml: { example: "<catalog><book id=\"1\"><title>Integ</title></book></catalog>", options: ["format", "minify"], run: ({ input, option }) => option === "minify" ? minifyXml(input) : prettyXml(input) },
  querystring: { example: "https://example.com/?utm_source=newsletter&tag=tools&tag=privacy", run: ({ input }) => json(parseQueryString(input)) },
  numberbase: { example: "255", secondaryExample: "10", secondaryLabel: "Source base", options: ["2", "8", "10", "16", "36"], run: ({ input, secondary, option }) => convertNumberBase(input, Number(secondary || 10), Number(option || 16)) },
  binarytext: { example: "Hello, 世界", options: ["encode", "decode"], run: ({ input, option }) => option === "decode" ? binaryToText(input) : textToBinary(input) },
  base32: { example: "Hello, 世界", options: ["encode", "decode"], run: ({ input, option }) => option === "decode" ? base32Decode(input) : base32Encode(input) },
  lorem: { example: "3", secondaryExample: "48", secondaryLabel: "Words per paragraph", run: ({ input, secondary }) => placeholderText(Number(input || 3), "paragraphs", { wordsPerParagraph: Number(secondary || 48) }).join("\n\n") },
  markdown: { example: "# Release notes\n\nShip **private** tools with a [safe link](https://tools.integ.life).\n\n- [x] Live preview\n- [ ] Tables and `code`\n\n| Tool | Status |\n|------|:------:|\n| Diff | Ready |\n\n> Everything runs in your browser.", run: ({ input }) => markdownToHtml(input) },
  useragent: { example: typeof navigator === "undefined" ? "Mozilla/5.0 Chrome/120.0 Safari/537.36" : navigator.userAgent, run: ({ input }) => json(parseUserAgent(input)) },
  httpstatus: { example: "429", run: ({ input }) => json(lookupHttpStatus(Number(input))) },
  mime: { example: "report.json", run: ({ input }) => lookupMimeType(input) },
  subnet: { example: "192.168.1.10/24", run: ({ input }) => json(calculateSubnet(input)) },
  downloadtime: { example: "1024", secondaryExample: "100", secondaryLabel: "Connection speed (Mbps)", run: ({ input, secondary }) => json(estimateDownloadTime(Number(input) * 1024 * 1024, Number(secondary))) },
  tokens: { example: "Estimate how much context this multilingual prompt may use. 你好，世界。", run: ({ input }) => json(estimateTokens(input)) },
  redactor: { example: "Email ada@example.com, call +1 (415) 555-0123, server 192.168.1.10, Bearer eyJhbGciOiJIUzI1NiJ9.payload.signature", run: ({ input }) => applyRedaction(input, findPii(input)).text },
};

export const getDeveloperEngine = (kind: string) => developerEngines[kind];
