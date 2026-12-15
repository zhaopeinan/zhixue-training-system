import { createRouter, publicQuery } from "./middleware";
import { authRouter, userRouter } from "./authRouter";
import { classRouter } from "./classRouter";
import { materialRouter } from "./materialRouter";
import { driveRouter } from "./driveRouter";
import { caseRouter } from "./caseRouter";
import { adminRouter } from "./adminRouter";

export const appRouter = createRouter({
  ping: publicQuery.query(() => ({ ok: true, ts: Date.now() })),
  auth: authRouter,
  users: userRouter,
  classes: classRouter,
  materials: materialRouter,
  drive: driveRouter,
  cases: caseRouter,
  admin: adminRouter,
});

export type AppRouter = typeof appRouter;
