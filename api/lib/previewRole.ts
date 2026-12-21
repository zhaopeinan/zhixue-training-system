export function previewRole(role: "user" | "admin", asStudent?: boolean): "user" | "admin" {
  return role === "admin" && asStudent ? "user" : role;
}

export function isStudentPreview(role: "user" | "admin", asStudent?: boolean) {
  return role === "admin" && Boolean(asStudent);
}
