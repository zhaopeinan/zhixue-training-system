import { TRPCError } from "@trpc/server";
import { publicQuery } from "../middleware";
import { getSessionUser } from "./session";

export const authedQuery = publicQuery.use(async ({ ctx, next }) => {
  const user = await getSessionUser(ctx.req);
  if (!user) throw new TRPCError({ code: "UNAUTHORIZED", message: "请先登录" });
  return next({ ctx: { ...ctx, user } });
});

export const adminQuery = authedQuery.use(async ({ ctx, next }) => {
  if (ctx.user.role !== "admin") {
    throw new TRPCError({ code: "FORBIDDEN", message: "仅管理员可执行此操作" });
  }
  return next();
});
