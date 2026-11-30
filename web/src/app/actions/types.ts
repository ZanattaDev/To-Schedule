export type FormState = {
  error?: string;
  success?: string;
  fieldErrors?: Record<string, string>;
  // valores enviados, para reexibir o formulário após erro
  values?: Record<string, string>;
} | null;

export function fieldErrorsFrom(issues: { path: PropertyKey[]; message: string }[]) {
  const out: Record<string, string> = {};
  for (const issue of issues) {
    const key = String(issue.path[0] ?? "");
    if (!out[key]) out[key] = issue.message;
  }
  return out;
}

export function formValues(formData: FormData, keys: string[]) {
  return Object.fromEntries(keys.map((k) => [k, String(formData.get(k) ?? "")]));
}
