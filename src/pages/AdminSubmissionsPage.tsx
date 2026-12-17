import { ArrowLeft } from "lucide-react";
import { Link, useNavigate, useParams } from "react-router";
import { CaseSubmissionsPanel } from "@/components/CaseSubmissionsPanel";
import { Button } from "@/components/ui/button";
import { errorMessage } from "@/lib/format";
import { trpc } from "@/providers/trpc";
import { formatCaseTitle } from "@contracts/cases";

export default function AdminSubmissionsPage() {
  const { classId: rawClassId, caseId: rawCaseId } = useParams();
  const classId = Number(rawClassId);
  const caseId = Number(rawCaseId);
  const navigate = useNavigate();
  const valid = Number.isInteger(classId) && classId > 0 && Number.isInteger(caseId) && caseId > 0;
  const query = trpc.cases.get.useQuery({ caseId }, { enabled: valid, retry: false });
  const backPath = `/classes/${classId}?tab=cases`;

  if (!valid) return <div className="page-container"><Link to="/classes" className="inline-flex min-h-11 items-center gap-2 text-primary"><ArrowLeft />返回培训班</Link><p className="mt-10 text-center text-sm text-muted-foreground">提交地址无效</p></div>;
  if (query.isLoading) return <div className="page-container"><div className="h-8 w-48 animate-pulse bg-muted" /><div className="mt-8 h-40 animate-pulse rounded-xl border bg-card" /></div>;
  if (query.isError || !query.data || query.data.classId !== classId) return <div className="page-container"><Link to={backPath} className="inline-flex min-h-11 items-center gap-2 text-primary"><ArrowLeft />返回班级案例</Link><div className="py-20 text-center"><p className="font-semibold">无法打开提交列表</p><p className="mt-2 text-sm text-muted-foreground">{query.error ? errorMessage(query.error) : "案例不存在或不属于当前班级"}</p><Button className="mt-5" variant="outline" onClick={() => query.refetch()}>重新加载</Button></div></div>;

  const item = query.data;
  return (
    <div className="page-container">
      <Link to={backPath} className="inline-flex min-h-11 items-center gap-2 text-sm font-medium text-primary"><ArrowLeft />返回班级案例</Link>
      <header className="mt-5 border-b pb-7">
        <p className="text-sm font-semibold text-primary">学员提交</p>
        <h1 className="mt-1 break-words text-2xl font-bold tracking-tight sm:text-3xl">{formatCaseTitle(item.title, item.caseNumber)}</h1>
        <p className="mt-2 max-w-3xl text-sm leading-6 text-muted-foreground">查看学员填写情况、筛选并导出提交记录；点击「复核/驳回」可选择通过、驳回保留内容或清空后让学员重填。</p>
      </header>
      <CaseSubmissionsPanel key={item.id} caseId={item.id} caseType={item.caseType} caseTitle={formatCaseTitle(item.title, item.caseNumber)} workbuddyDownloadUrl={item.workbuddyDownloadUrl} onClose={() => navigate(backPath)} />
    </div>
  );
}
