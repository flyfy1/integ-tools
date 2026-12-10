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
};

export type DataLabels = Labels;
export const dataLabels = (locale: Locale): Labels => locale === "zh" ? zh : en;
export const fmt = (template: string, values: Record<string, string | number>) => template.replace(/\{(\w+)\}/g, (_, k: string) => String(values[k] ?? ""));
