export const cls = (...c: (string | boolean | undefined)[]): string => 
  c.filter(Boolean).join(" ");

export function timeAgo(date: string | Date): string {
  const d = typeof date === "string" ? new Date(date) : date;
  const now = new Date();
  const diffMs = now.getTime() - d.getTime();
  
  // Handle invalid dates
  if (isNaN(diffMs) || diffMs < 0) {
    return "just now";
  }
  
  const diffSeconds = Math.floor(diffMs / 1000);
  const diffMinutes = Math.floor(diffSeconds / 60);
  const diffHours = Math.floor(diffMinutes / 60);
  const diffDays = Math.floor(diffHours / 24);
  const diffWeeks = Math.floor(diffDays / 7);
  const diffMonths = Math.floor(diffDays / 30);
  const diffYears = Math.floor(diffDays / 365);
  
  const rtf = new Intl.RelativeTimeFormat(undefined, { numeric: "auto" });
  
  if (diffSeconds < 60) {
    return rtf.format(-diffSeconds, "second");
  } else if (diffMinutes < 60) {
    return rtf.format(-diffMinutes, "minute");
  } else if (diffHours < 24) {
    return rtf.format(-diffHours, "hour");
  } else if (diffDays < 7) {
    return rtf.format(-diffDays, "day");
  } else if (diffWeeks < 4) {
    return rtf.format(-diffWeeks, "week");
  } else if (diffMonths < 12) {
    return rtf.format(-diffMonths, "month");
  } else {
    return rtf.format(-diffYears, "year");
  }
}

export const makeId = (p: string): string => `${p}${Math.random().toString(36).slice(2, 10)}`;

