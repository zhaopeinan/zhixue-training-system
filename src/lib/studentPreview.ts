export const STUDENT_PREVIEW_PARAM = "preview";
export const STUDENT_PREVIEW_VALUE = "student";

export function isStudentPreview(search: URLSearchParams | string | null | undefined, isAdmin: boolean) {
  if (!isAdmin) return false;
  const params = typeof search === "string" ? new URLSearchParams(search.startsWith("?") ? search.slice(1) : search) : search;
  return params?.get(STUDENT_PREVIEW_PARAM) === STUDENT_PREVIEW_VALUE;
}

export function withStudentPreview(path: string, preview: boolean) {
  if (!preview) return path;
  const [base, query = ""] = path.split("?");
  const params = new URLSearchParams(query);
  params.set(STUDENT_PREVIEW_PARAM, STUDENT_PREVIEW_VALUE);
  const next = params.toString();
  return next ? `${base}?${next}` : base;
}

export function withoutStudentPreview(path: string) {
  const [base, query = ""] = path.split("?");
  const params = new URLSearchParams(query);
  params.delete(STUDENT_PREVIEW_PARAM);
  const next = params.toString();
  return next ? `${base}?${next}` : base;
}
