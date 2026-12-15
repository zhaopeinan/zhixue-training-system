import { Link } from "react-router";
import { Button } from "@/components/ui/button";

export default function NotFoundPage() {
  return <div className="flex min-h-dvh flex-col items-center justify-center bg-background px-5 text-center"><p className="text-sm font-semibold text-primary">404</p><h1 className="mt-3 text-2xl font-bold">页面不存在</h1><p className="mt-2 text-sm text-muted-foreground">地址可能已变更，返回培训班继续学习。</p><Button asChild className="mt-6"><Link to="/classes">返回培训班</Link></Button></div>;
}
