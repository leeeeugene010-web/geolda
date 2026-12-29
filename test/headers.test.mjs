import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs'; import { createHash } from 'node:crypto'; import { CSP } from '../src/headers.js';
const r = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
test('보안 머리글이 두 곳에서 같고 importmap 해시가 맞다', () => { const map = /<script type="importmap">([\s\S]*?)<\/script>/.exec(r('public/index.html'))[1]; assert.ok(CSP.includes(`'sha256-${createHash('sha256').update(map).digest('base64')}'`), 'tools/headers.mjs를 다시 돌리세요'); assert.ok(r('public/_headers').includes(CSP)); });
test('화면 코드에 인라인 스크립트가 없다', () => { assert.equal((r('public/index.html').match(/<script(?![^>]*(?:src=|importmap))/g) || []).length, 0); assert.ok(!/\son\w+=/.test(r('public/index.html'))); });
