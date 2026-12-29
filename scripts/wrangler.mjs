// 윈도우와 맥에서 똑같이 도는 Cloudflare 명령 실행
import { execFileSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
export const root = fileURLToPath(new URL('..', import.meta.url)); export const bin = fileURLToPath(new URL('../node_modules/wrangler/bin/wrangler.js', import.meta.url));
export const wrangler = (args, o = {}) => execFileSync(process.execPath, [bin, ...args], { cwd: root, encoding: 'utf8', stdio: ['inherit', 'pipe', 'inherit'], maxBuffer: 5e7, ...o });
