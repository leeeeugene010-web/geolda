import { Kit } from '../kit.js';
export { MUSEUMS } from './list.js';
export async function buildMuseum(id) {
  const k = new Kit(); (await import(`./${id}.js`)).default(k);
  // 이름이 같은 벽이 여럿이면 관람 순서대로 번호를 붙인다
  const n = {}, i = {}, key = (r) => r.zone + '|' + r.name; for (const r of k.runs) n[key(r)] = (n[key(r)] || 0) + 1; for (const r of k.runs) { const q = key(r); if (n[q] > 1) r.name = `${r.name} ${(i[q] = (i[q] || 0) + 1)}`; } for (const r of k.runs) r.label = r.name.startsWith(r.zone) ? r.name : `${r.zone} ${r.name}`; return k;
}
