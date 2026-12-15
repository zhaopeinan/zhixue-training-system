import { z } from "zod";

export const PASSWORD_REQUIREMENTS = "至少 8 位，包含大写字母、小写字母、数字和特殊字符";

export const phoneSchema = z.string().trim().regex(/^1[3-9]\d{9}$/, "请输入正确的 11 位手机号");

export const strongPasswordSchema = z.string()
  .min(8, "密码至少 8 位")
  .max(72, "密码最多 72 位")
  .regex(/[a-z]/, "密码需包含小写字母")
  .regex(/[A-Z]/, "密码需包含大写字母")
  .regex(/\d/, "密码需包含数字")
  .regex(/[^A-Za-z0-9]/, "密码需包含特殊字符");
