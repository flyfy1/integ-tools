// Kind → component for the data & text tools that have their own workbench.
// App.tsx's ToolBox asks this first and falls back to the generic DeveloperTool.
import type { ReactNode } from "react";
import type { Locale } from "../i18n";
import { devExamples } from "../toolExamples";
import { JsonFormatter } from "./JsonFormatter";

const tools: Record<string, (locale: Locale) => ReactNode> = {
  json: locale => <JsonFormatter key="json" locale={locale} example={devExamples.json} />,
};

export const dataTool = (kind: string, locale: Locale): ReactNode | null => tools[kind]?.(locale) ?? null;
