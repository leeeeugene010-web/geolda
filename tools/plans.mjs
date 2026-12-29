// 고르기 화면에 쓸 작은 도면을 미리 뽑아 둔다 → public/js/plans.js
import { writeFileSync } from 'node:fs'; import { MUSEUMS, buildMuseum } from '../public/js/museums/index.js'; import { planOf } from '../public/js/plan.js';
const out = {}, r = (d) => d.replace(/-?\d+\.\d+/g, (v) => +(+v).toFixed(1)); for (const m of MUSEUMS) { const p = planOf(await buildMuseum(m.id)); out[m.id] = { box: p.box, foot: r(p.foot), floor: p.floor.map(r), wall: r(p.wall), mark: r(p.mark), slab: r(p.slab) }; }
writeFileSync(new URL('../public/js/plans.js', import.meta.url), '// tools/plans.mjs가 만든 파일\nexport default ' + JSON.stringify(out) + ';\n'); console.log(Object.entries(out).map(([k, v]) => k + ' ' + JSON.stringify(v).length).join(', '));
