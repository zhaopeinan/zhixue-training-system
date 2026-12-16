const chineseDigits = ["零", "一", "二", "三", "四", "五", "六", "七", "八", "九"];

export const submissionStatuses = ["draft", "submitted", "reviewed", "returned"] as const;
export type SubmissionStatus = (typeof submissionStatuses)[number];

// The case itself is binary: submitted or not submitted. Review outcomes are
// metadata layered on top of a submission; a returned case is editable and
// therefore counts as not submitted again.
export function isSubmissionSubmitted(status: SubmissionStatus | null | undefined) {
  return status === "submitted" || status === "reviewed";
}

export function isSubmissionLocked(status: SubmissionStatus | null | undefined) {
  return isSubmissionSubmitted(status);
}

export function submissionDisplayLabel(status: SubmissionStatus | null | undefined) {
  return isSubmissionSubmitted(status) ? "已提交" : "未提交";
}

export function stripCaseNumber(title: string) {
  return title.trim().replace(/^案例[一二三四五六七八九十百\d]+[：:]\s*/, "");
}

export function formatCaseTitle(title: string, caseNumber: number) {
  let ordinal = String(caseNumber);
  if (caseNumber > 0 && caseNumber < 10) ordinal = chineseDigits[caseNumber];
  else if (caseNumber === 10) ordinal = "十";
  else if (caseNumber > 10 && caseNumber < 20) ordinal = `十${chineseDigits[caseNumber % 10]}`;
  else if (caseNumber >= 20 && caseNumber < 100) ordinal = `${chineseDigits[Math.floor(caseNumber / 10)]}十${caseNumber % 10 ? chineseDigits[caseNumber % 10] : ""}`;
  return `案例${ordinal}：${stripCaseNumber(title)}`;
}
