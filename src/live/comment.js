// Lines of code commented out, or back in, with // (Ctrl+/ in the code lane's editors). wax-core/src/codelane/comment_lines.cpp is the same in C++.
const MARK = '// ';

// The lines the selection from `from` to `to` touches, changed: { start, end, text, from, to } (`text` goes in place of start..end; from and to:
// the selection after it), or null when these lines are all blank. They go back in when every one of them is a comment, and out otherwise.
export function toggleComment(code, from, to) {
  const start = code.lastIndexOf('\n', from - 1) + 1;
  const last = to > from && code[to - 1] === '\n' ? to - 1 : to;   // (a selection that ends at the start of a line does not touch that line)
  const newline = code.indexOf('\n', last), end = newline < 0 ? code.length : newline;
  const lines = code.slice(start, end).split('\n');
  const written = lines.filter(line => line.trim());
  if (!written.length) return null;
  const indentOf = line => /^[ \t]*/.exec(line)[0].length;
  const back = written.every(line => line.startsWith('//', indentOf(line)));
  const column = Math.min(...written.map(indentOf));   // the marks stand under each other
  let at = start, newFrom = from, newTo = to;
  const changed = lines.map(line => {
    const lineAt = at;
    at += line.length + 1;
    if (!line.trim()) return line;
    if (!back) {
      const place = lineAt + column;
      if (from > place || (from === place && from === to)) newFrom += MARK.length;
      if (to >= place) newTo += MARK.length;
      return line.slice(0, column) + MARK + line.slice(column);
    }
    const indent = indentOf(line), length = line[indent + 2] === ' ' ? 3 : 2, place = lineAt + indent;
    newFrom -= Math.max(0, Math.min(from - place, length));
    newTo -= Math.max(0, Math.min(to - place, length));
    return line.slice(0, indent) + line.slice(indent + length);
  });
  return { start, end, text: changed.join('\n'), from: newFrom, to: newTo };
}

// Whether a key event is Ctrl+/ (Cmd+/ on a Mac), on the keyboards that have / behind Shift as well.
export const isCommentKey = e => (e.ctrlKey || e.metaKey) && !e.altKey && (e.key === '/' || e.code === 'Slash' || e.code === 'NumpadDivide');

// Does it in a text box, as typing does it: Ctrl+Z takes it back.
export function toggleCommentIn(textarea) {
  const change = toggleComment(textarea.value, textarea.selectionStart, textarea.selectionEnd);
  if (!change) return;
  textarea.setSelectionRange(change.start, change.end);
  if (!document.execCommand('insertText', false, change.text)) {
    textarea.setRangeText(change.text);
    textarea.dispatchEvent(new Event('input', { bubbles: true }));
  }
  textarea.setSelectionRange(change.from, change.to);
}
