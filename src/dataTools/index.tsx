// Kind → component for the data & text tools that have their own workbench.
// App.tsx's ToolBox asks this first and falls back to the generic DeveloperTool.
import type { ReactNode } from "react";
import type { Locale } from "../i18n";
import { devExamples } from "../toolExamples";
import { getDeveloperEngine } from "../engines/registry";
import { JsonFormatter } from "./JsonFormatter";
import { TextDiff } from "./TextDiff";
import { RegexTester } from "./RegexTester";
import { MarkdownPreview } from "./MarkdownPreview";
import { JsonPathTester, JsonToCsv, JsonToTypeScript, JsonToYaml, JsonlValidator } from "./JsonFamily";

// Starting examples match the localized intros ("fox", "alpha, beta, gamma").
const diffExampleB = "alpha\nbeta changed\ndelta";
const regexExampleText = "The quick brown fox jumps over the lazy fox.";

const tools: Record<string, (locale: Locale) => ReactNode> = {
  json: locale => <JsonFormatter key="json" locale={locale} example={devExamples.json} />,
  diff: locale => <TextDiff key="diff" locale={locale} exampleA={devExamples.diff} exampleB={diffExampleB} />,
  regex: locale => <RegexTester key="regex" locale={locale} examplePattern={devExamples.regex} exampleText={regexExampleText} />,
  markdown: locale => <MarkdownPreview key="markdown" locale={locale} example={getDeveloperEngine("markdown")!.example} />,
  csv: locale => <JsonToCsv key="csv" locale={locale} example={devExamples.csv} />,
  yaml: locale => <JsonToYaml key="yaml" locale={locale} example={devExamples.yaml} />,
  "json-typescript": locale => <JsonToTypeScript key="ts" locale={locale} example={getDeveloperEngine("json-typescript")!.example} exampleName={getDeveloperEngine("json-typescript")!.secondaryExample!} />,
  jsonl: locale => <JsonlValidator key="jsonl" locale={locale} example={getDeveloperEngine("jsonl")!.example} />,
  jsonpath: locale => <JsonPathTester key="jsonpath" locale={locale} example={getDeveloperEngine("jsonpath")!.example} examplePath={getDeveloperEngine("jsonpath")!.secondaryExample!} />,
};

export const dataTool = (kind: string, locale: Locale): ReactNode | null => tools[kind]?.(locale) ?? null;
