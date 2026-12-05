import * as Diff from 'diff';

export function getDiff(oldText: string, newText: string) {
  return Diff.diffLines(oldText, newText);
}
