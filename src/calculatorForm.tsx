import { useMemo, useState } from "react";
import { copy, type Locale } from "./i18n";
import { translateField, translateResultValue } from "./toolLocales";
import { getCalculator, initialCalculatorValues, type CalculatorDefinition } from "./calculators";

export function Calculator({ kind, locale }: { kind: string; locale: Locale }) {
  const t = copy[locale], definition = getCalculator(kind);
  if (!definition) return <section className="workbench"><p>Calculator unavailable.</p></section>;
  return <CalculatorForm key={kind} definition={definition} locale={locale} labels={{ calculations: t.calculations, note: t.note, result: t.result }} />;
}

function CalculatorForm({ definition, locale, labels }: { definition: CalculatorDefinition; locale: Locale; labels: { calculations: string; note: string; result: string } }) {
  const [values, setValues] = useState(() => initialCalculatorValues(definition));
  const results = useMemo(() => definition.calculate(values), [definition, values]);
  return <section className="workbench calculator">
    <div className="work-head"><b>{labels.calculations}</b><span>{labels.note}</span></div>
    <div className="form-grid">{definition.fields.map(field => <label key={field.key}>{translateField(field.label, locale)}<input type="number" min={field.min} max={field.max} step={field.step ?? "any"} value={values[field.key]} onChange={event => setValues({ ...values, [field.key]: Number(event.target.value) })} /></label>)}</div>
    <div className="result"><p className="eyebrow">{labels.result}</p>{results.map(item => <div key={item.key}><span>{translateField(item.label, locale)}</span><strong>{translateResultValue(item.value, locale)}</strong></div>)}</div>
  </section>;
}
