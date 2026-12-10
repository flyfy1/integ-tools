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
import { CaseConverter, HtmlEntities, LoremIpsum, PiiRedactor, SlugGenerator, SortLines, SqlFormatter, TokenEstimator, UnicodeEscape, WordCounter, XmlFormatter } from "./TextToolsUi";

const engineExample = (kind: string) => getDeveloperEngine(kind)!.example;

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
  xml: locale => <XmlFormatter key="xml" locale={locale} example={engineExample("xml")} />,
  sql: locale => <SqlFormatter key="sql" locale={locale} example={engineExample("sql")} />,
  lines: locale => <SortLines key="lines" locale={locale} example={devExamples.lines} />,
  case: locale => <CaseConverter key="case" locale={locale} example={devExamples.case} />,
  wordcount: locale => <WordCounter key="wordcount" locale={locale} example={devExamples.wordcount} />,
  lorem: locale => <LoremIpsum key="lorem" locale={locale} example={engineExample("lorem")} exampleWords={getDeveloperEngine("lorem")!.secondaryExample!} />,
  slug: locale => <SlugGenerator key="slug" locale={locale} example={devExamples.slug} />,
  html: locale => <HtmlEntities key="html" locale={locale} example={devExamples.html} />,
  unicode: locale => <UnicodeEscape key="unicode" locale={locale} example={devExamples.unicode} />,
  redactor: locale => <PiiRedactor key="redactor" locale={locale} example={engineExample("redactor")} />,
  tokens: locale => <TokenEstimator key="tokens" locale={locale} example={engineExample("tokens")} />,
  jsonpath: locale => <JsonPathTester key="jsonpath" locale={locale} example={getDeveloperEngine("jsonpath")!.example} examplePath={getDeveloperEngine("jsonpath")!.secondaryExample!} />,
};

export const dataTool = (kind: string, locale: Locale): ReactNode | null => tools[kind]?.(locale) ?? null;
