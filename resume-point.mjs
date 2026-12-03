export function splitResumePoint(line) {
  const match = line.match(/^([^：:\n。！？；]{2,26})\s*[：:]\s*(\S.*)$/u);
  return match ? { keyword: match[1].trim(), text: match[2] } : { keyword: '', text: line };
}
