// UI strings for the data & text tools. Chinese and English are written out; the other
// locales fall back to English (their page chrome stays localized by i18n.ts).
import type { Locale } from "../i18n.ts";

const en = {
  text: "Text", tree: "Tree", openFile: "Open file", download: "Download", copied: "Copied", copyFailed: "Copy failed",
  dropHint: "Drop a file here", format: "Format", minify: "Minify", indent: "Indent", spaces2: "2 spaces", spaces4: "4 spaces", tab: "Tab",
  expandAll: "Expand all", collapseAll: "Collapse all", level: "Level", search: "Search keys and values", matches: "{n} matches", noMatches: "No matches",
  truncatedMatches: "first {n} matches", clickToCopy: "Click a row to copy its JSONPath · ↑↓←→ to navigate · Enter copies",
  pathCopied: "Copied {path}", copyValue: "Copy value", copyPath: "Copy path", keys: "{n} keys", items: "{n} items",
  nodes: "{n} nodes", depth: "depth {n}", valid: "Valid JSON", invalid: "Invalid JSON", jump: "Show in editor",
  large: "Large input: live parsing is paused. Press Run (Ctrl/⌘ + Enter).", shortcut: "Ctrl/⌘ + Enter",
  errLine: "Line {line}, column {column}", emptyTree: "Paste JSON on the left to see the tree.",
  err: {
    empty: "The input is empty.", end: "The JSON ends too early. Expected {expected}.", unexpected: "Unexpected “{found}”. Expected {expected}.",
    "trailing-comma": "Trailing comma: JSON does not allow a comma before a closing bracket.", "single-quote": "JSON strings and keys need double quotes, not single quotes.",
    "unquoted-key": "Object keys must be in double quotes.", "bad-escape": "Invalid escape sequence in a string.", "control-char": "Unescaped line break or control character inside a string.",
    "bad-number": "Invalid number (no leading zeros, NaN or Infinity).", extra: "Extra content after the end of the JSON value.", "too-deep": "The JSON is nested too deeply.",
  } as Record<string, string>,
  valueWord: "a value",
  // text diff
  original: "Original text", changed: "Changed text", split: "Side by side", unified: "Unified", ignoreWs: "Ignore whitespace", ignoreCase: "Ignore case",
  onlyChanges: "Hide unchanged lines", swap: "⇄ Swap", identical: "No differences — the two texts match.", added: "{n} added", removed: "{n} removed",
  unfold: "Show {n} unchanged lines", approx: "The texts differ too much for a minimal diff; part of it is shown as a block replacement.", moreRows: "Showing the first {n} rows.",
  // regex
  pattern: "Pattern", flags: "Flags", testText: "Test string", replaceWith: "Replace with", replaceResult: "Replacement result", matchCount: "{n} matches", noMatch: "No match",
  timeout: "Stopped after 1 second: the pattern may backtrack catastrophically.", match: "Match", group: "Group", index: "Index", showAll: "Show all",
  flagNames: { g: "global — find all matches", i: "ignore case", m: "multiline — ^ and $ match at line breaks", s: "dotAll — . matches newlines", u: "unicode", y: "sticky" } as Record<string, string>,
  copyLiteral: "Copy as /regex/", emptyMatch: "(empty)",
  // markdown
  preview: "Preview", html: "HTML", edit: "Edit", downloadHtml: "↓ .html", downloadMd: "↓ .md", draftSaved: "Draft is kept in this browser only.",
  // JSON family
  quoteAll: "Quote every field", delimiter: "Delimiter", comma: "Comma ,", semicolon: "Semicolon ;", tabChar: "Tab", flatten: "Flatten nested objects (a.b columns)", bom: "Excel-friendly (UTF-8 BOM)",
  tableInfo: "{rows} rows × {cols} columns · from {source}", previewRows: "Preview of the first {n} rows",
  rootName: "Root type name", declStyle: "Declare as", badName: "The root type name must be a valid TypeScript identifier (letters, digits, _ or $).", lineCol: "Line {line}, column {column}",
  validLines: "{n} valid", invalidLines: "{n} invalid", blankLines: "{n} blank", keyFreq: "Keys per line", downloadValid: "↓ Valid lines only", copyArray: "Copy as JSON array",
  allValid: "Every line is valid JSON.", inconsistent: "{n} lines are missing keys that other lines have.",
  path: "JSONPath", results: "{n} results", tryLabel: "Try:", treeHint: "Click a node in the tree to use its path.", noResults: "No results for this path.",
};
type Labels = typeof en;

const zh: Labels = {
  text: "文本", tree: "树", openFile: "打开文件", download: "下载", copied: "已复制", copyFailed: "复制失败",
  dropHint: "把文件拖到这里", format: "格式化", minify: "压缩", indent: "缩进", spaces2: "2 空格", spaces4: "4 空格", tab: "Tab",
  expandAll: "全部展开", collapseAll: "全部折叠", level: "层级", search: "搜索键名和值", matches: "{n} 处匹配", noMatches: "没有匹配",
  truncatedMatches: "前 {n} 处匹配", clickToCopy: "点击一行复制它的 JSONPath · ↑↓←→ 移动 · Enter 复制",
  pathCopied: "已复制 {path}", copyValue: "复制值", copyPath: "复制路径", keys: "{n} 个键", items: "{n} 项",
  nodes: "{n} 个节点", depth: "{n} 层", valid: "JSON 有效", invalid: "JSON 无效", jump: "在编辑器中定位",
  large: "输入较大，已暂停实时解析。请点「运行」（Ctrl/⌘ + Enter）。", shortcut: "Ctrl/⌘ + Enter",
  errLine: "第 {line} 行，第 {column} 列", emptyTree: "在左侧粘贴 JSON，这里显示树状结构。",
  err: {
    empty: "输入为空。", end: "JSON 提前结束了，这里应该是 {expected}。", unexpected: "这里不应出现“{found}”，应该是 {expected}。",
    "trailing-comma": "多余的逗号：JSON 不允许在右括号前加逗号。", "single-quote": "JSON 的字符串和键名要用双引号，不能用单引号。",
    "unquoted-key": "对象的键名必须加双引号。", "bad-escape": "字符串里有无效的转义序列。", "control-char": "字符串里有未转义的换行或控制字符。",
    "bad-number": "数字格式无效（不能有前导零、NaN 或 Infinity）。", extra: "JSON 结束后还有多余内容。", "too-deep": "JSON 嵌套层级过深。",
  },
  valueWord: "一个值",
  original: "原文本", changed: "修改后", split: "并排", unified: "合并", ignoreWs: "忽略空白", ignoreCase: "忽略大小写",
  onlyChanges: "隐藏未改动的行", swap: "⇄ 交换", identical: "没有差异：两段文本相同。", added: "新增 {n} 行", removed: "删除 {n} 行",
  unfold: "展开 {n} 行未改动内容", approx: "两段文本差异过大，部分内容按整块替换显示。", moreRows: "只显示前 {n} 行。",
  pattern: "正则表达式", flags: "修饰符", testText: "测试文本", replaceWith: "替换为", replaceResult: "替换结果", matchCount: "{n} 处匹配", noMatch: "没有匹配",
  timeout: "运行超过 1 秒已停止：这个表达式可能发生灾难性回溯。", match: "匹配", group: "分组", index: "位置", showAll: "显示全部",
  flagNames: { g: "全局：找出所有匹配", i: "忽略大小写", m: "多行：^ 和 $ 匹配每一行", s: "dotAll：. 也匹配换行", u: "Unicode 模式", y: "粘连匹配" },
  copyLiteral: "复制为 /正则/", emptyMatch: "（空）",
  preview: "预览", html: "HTML", edit: "编辑", downloadHtml: "↓ .html", downloadMd: "↓ .md", draftSaved: "草稿只保存在这个浏览器里。",
  quoteAll: "每个值都加引号", delimiter: "分隔符", comma: "逗号 ,", semicolon: "分号 ;", tabChar: "制表符 Tab", flatten: "展开嵌套对象（生成 a.b 列）", bom: "Excel 兼容（UTF-8 BOM）",
  tableInfo: "{rows} 行 × {cols} 列 · 数据取自 {source}", previewRows: "预览前 {n} 行",
  rootName: "根类型名", declStyle: "声明方式", badName: "根类型名必须是合法的 TypeScript 标识符（字母、数字、_ 或 $）。", lineCol: "第 {line} 行，第 {column} 列",
  validLines: "{n} 行有效", invalidLines: "{n} 行无效", blankLines: "{n} 个空行", keyFreq: "各字段出现的行数", downloadValid: "↓ 只下载有效行", copyArray: "复制为 JSON 数组",
  allValid: "每一行都是有效的 JSON。", inconsistent: "有 {n} 行缺少其他行里有的字段。",
  path: "JSONPath 表达式", results: "{n} 个结果", tryLabel: "试试：", treeHint: "点击树中的节点，自动填入它的路径。", noResults: "这个路径没有匹配结果。",
};

export type DataLabels = Labels;
/** Localised explanation of a JSON syntax error (codes from jsonModel). */
export function jsonErrorText(L: Labels, error: { code: string; found: string; expected: string }) {
  const expected = error.expected === "value" ? L.valueWord : error.expected.split(" ").map(x => `“${x}”`).join(" / ");
  return (L.err[error.code] || error.code).replace(/\{(\w+)\}/g, (_, k: string) => k === "found" ? error.found : k === "expected" ? expected : "");
}
export const dataLabels = (locale: Locale): Labels => locale === "zh" ? zh : en;
export const fmt = (template: string, values: Record<string, string | number>) => template.replace(/\{(\w+)\}/g, (_, k: string) => String(values[k] ?? ""));
