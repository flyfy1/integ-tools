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

export const diffExampleB = "# Release checklist\nversion: 1.4.1\nowner: Ada Lovelace\n1. Run the test suite\n2. Update the changelog\n3. Tag the release\n4. Deploy to production\n5. Smoke-test sign-in and checkout\nnotify: #releases";
export const regexExampleText = "Invoice INV-0042 was issued on 2026-12-10 and is due 2027-01-09.\nPaid on 2026-12-28 by ada@example.com (ref 7731).";

const tools: Record<string, (locale: Locale) => ReactNode> = {
  json: locale => <JsonFormatter key="json" locale={locale} example={devExamples.json} />,
  diff: locale => <TextDiff key="diff" locale={locale} exampleA={devExamples.diff} exampleB={diffExampleB} />,
  regex: locale => <RegexTester key="regex" locale={locale} examplePattern={devExamples.regex} exampleText={regexExampleText} />,
  markdown: locale => <MarkdownPreview key="markdown" locale={locale} example={getDeveloperEngine("markdown")!.example} />,
};

export const dataTool = (kind: string, locale: Locale): ReactNode | null => tools[kind]?.(locale) ?? null;
