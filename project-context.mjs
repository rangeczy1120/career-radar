import { projectBriefFields } from './career-profile-core.mjs';

export const digestPattern = /^[a-f0-9]{64}$/;
export function projectPrefix(owner, id) {
  return 'project-sources/' + owner.split('/').at(-1).replace(/\.json$/, '') + '/' + id + '/';
}

export async function readProjectSource(bucket, prefix, id) {
  if (!digestPattern.test(id ?? '')) return null;
  const object = await bucket.get(prefix + id + '.json');
  return object ? object.json() : null;
}

const kinds = { overview: 'background', contribution: 'contribution', methods: 'method', outcomes: 'outcome', notes: 'contribution' };
const label = Object.assign({ notes: '我的补充说明' }, projectBriefFields);

export function projectBriefReferences(brief) {
  return Object.keys(kinds).flatMap(key => brief[key]?.trim() ? [{
    id: 'brief-' + key, label: label[key], kind: kinds[key], text: brief[key],
    scope: key === 'contribution' ? 'individual' : 'unknown',
  }] : []);
}

export function selectTerms(query) {
  const ignored = new Set(['工作', '岗位', '能力', '项目', '相关', '协助', '实习', '招聘', '要求', '优先', '负责', '团队']);
  const text = query.normalize('NFKC').toLowerCase();
  const terms = new Set(text.match(/[a-z][a-z\d+#.-]{1,24}/g) || []);
  for (const chinese of text.match(/\p{Script=Han}+/gu) || []) {
    for (let i = 0; i + 1 < chinese.length; i++) {
      const term = chinese.slice(i, i + 2);
      if (!ignored.has(term)) terms.add(term);
    }
  }
  return [...terms].slice(0, 360);
}

export async function relevantProjectReferences(bucket, owner, project, query) {
  const prefix = projectPrefix(owner, project.id);
  const ids = (project.projectBrief.sourceIds || []).slice(0, 8);
  const terms = selectTerms(query);
  const ranked = [];
  for (const id of ids) {
    const source = await readProjectSource(bucket, prefix, id);
    if (!source) continue;
    let available = 64000;
    for (const [index, section] of source.sections.entries()) {
      if (available <= 0) break;
      const excerpt = section.text.slice(0, available);
      available -= excerpt.length;
      const candidates = excerpt.match(/[\s\S]{1,580}/g) || [];
      for (const [offset, text] of candidates.entries()) {
        const normalized = text.normalize('NFKC').toLowerCase();
        const score = terms.reduce((total, term) => total + Number(normalized.includes(term)), 0);
        if (score) ranked.push({ id: `source-${id}-${index}-${offset}`, text, score,
          label: source.name + ' · ' + section.label, kind: 'background', scope: 'unknown' });
      }
    }
    if (ranked.length > 80) ranked.sort((a, b) => b.score - a.score).splice(30);
  }
  return [...projectBriefReferences(project.projectBrief), ...ranked.sort((a, b) => b.score - a.score).slice(0, 4)];
}

export function projectSummaryExcerpts(sources) {
  const perSource = Math.min(8000, Math.floor(14000 / sources.length));
  const passages = [];
  for (const source of sources) {
    const sections = source.sections;
    let candidates;
    if (sections.length <= 6) {
      candidates = sections;
    } else {
      // 均匀取首段、次段、1/3、2/3、末段，再优先补 README / 目录总览这类说明性段落（最多 6 段）
      const picked = new Set([0, 1, Math.floor(sections.length / 3), Math.floor(sections.length * 2 / 3), sections.length - 1]);
      for (const [index, section] of sections.entries()) {
        if (picked.size >= 6) break;
        if (/readme|目录总览/i.test(section.label || '')) picked.add(index);
      }
      candidates = [...picked].sort((a, b) => a - b).map(index => sections[index]);
    }
    const slice = Math.floor(perSource / Math.max(candidates.length, 1));
    for (const part of candidates) passages.push({ label: source.name + ' · ' + part.label, text: part.text.slice(0, slice) });
  }
  return passages;
}
