import type { ParameterSpec, RecordedNetworkEvent } from "@ghostskill/core";

export interface ParameterizationHint {
  name: string;
  value: string | number | boolean;
  description?: string;
}

export function parameterizeNetworkEvents(
  events: RecordedNetworkEvent[],
  hints: ParameterizationHint[] = [],
): {
  events: RecordedNetworkEvent[];
  parameters: Record<string, ParameterSpec>;
} {
  const parameters: Record<string, ParameterSpec> = {};

  for (const hint of hints) {
    const type =
      typeof hint.value === "number"
        ? "number"
        : typeof hint.value === "boolean"
          ? "boolean"
          : "string";
    parameters[hint.name] = {
      type,
      description: hint.description ?? `Parameter ${hint.name}`,
      required: true,
      example: hint.value,
    };
  }

  const replaceInValue = (val: unknown): unknown => {
    if (typeof val === "string") {
      let next = val;
      for (const hint of hints) {
        const needle = String(hint.value);
        if (needle.length > 0 && next.includes(needle)) {
          next = next.split(needle).join(`{{${hint.name}}}`);
        }
      }
      return next;
    }
    if (Array.isArray(val)) {
      return val.map(replaceInValue);
    }
    if (val && typeof val === "object") {
      const obj: Record<string, unknown> = {};
      for (const [k, v] of Object.entries(val as Record<string, unknown>)) {
        if (typeof v === "string" || typeof v === "number" || typeof v === "boolean") {
          const matchedHint = hints.find((h) => String(h.value) === String(v));
          if (matchedHint) {
            obj[k] = `{{${matchedHint.name}}}`;
            continue;
          }
        }
        obj[k] = replaceInValue(v);
      }
      return obj;
    }
    return val;
  };

  const parameterizedEvents = events.map((ev) => ({
    ...ev,
    url: String(replaceInValue(ev.url)),
    requestBody: replaceInValue(ev.requestBody),
  }));

  return { events: parameterizedEvents, parameters };
}
