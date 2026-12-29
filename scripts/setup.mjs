// 처음 한 번: npm run setup. Cloudflare에 데이터베이스를 만들고 번호를 설정 파일에 적는다.
import { readFileSync, writeFileSync } from 'node:fs'; import { wrangler } from './wrangler.mjs';
const f = new URL('../wrangler.jsonc', import.meta.url), none = '00000000-0000-0000-0000-000000000000', find = () => { const t = wrangler(['d1', 'list', '--json']); return JSON.parse(t.slice(t.indexOf('['))).find((d) => d.name === 'geolda')?.uuid; }; let c = readFileSync(f, 'utf8');
if (c.includes(none)) { console.log('데이터베이스를 찾거나 만드는 중'); let id = find(); if (!id) { wrangler(['d1', 'create', 'geolda'], { input: 'n\n', stdio: ['pipe', 'pipe', 'inherit'] }); id = find(); } if (!id) throw new Error('데이터베이스 번호를 찾지 못했어요. "npx wrangler d1 list"로 확인해 주세요.'); c = c.replace(none, id); writeFileSync(f, c); console.log('설정 파일에 적었어요: ' + id); }
wrangler(['d1', 'migrations', 'apply', 'geolda', '--remote'], { stdio: 'inherit' }); console.log('\n준비가 끝났어요. 이제 "npm run deploy"를 실행하세요.');
