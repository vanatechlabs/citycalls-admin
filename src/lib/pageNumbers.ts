// Page buttons for a long list: the first two, two in the middle (the open
// page and the next one, or the halfway pages near either end) and the last
// two. null is a "…"; up to 7 pages all show.
export function pageNumbers(current: number, total: number): (number | null)[] {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);
  const inMiddle = current > 2 && current < total - 1;
  const middle = inMiddle ? Math.min(current, total - 3) : Math.floor(total / 2);
  const shown = [...new Set([1, 2, middle, middle + 1, total - 1, total])].sort((a, b) => a - b);
  return shown.flatMap((page, i) => {
    const gap = i === 0 ? 0 : page - shown[i - 1] - 1;
    // A single skipped page takes no more room than the dots would.
    return gap === 0 ? [page] : gap === 1 ? [page - 1, page] : [null, page];
  });
}
