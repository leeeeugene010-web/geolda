// 받침에 맞는 조사: josa('루브르', '을', '를')
export function josa(w, a, b) { const c = String(w).trim().replace(/[^가-힣A-Za-z0-9]+$/, '').slice(-1), n = c.charCodeAt(0); const has = n >= 0xac00 && n <= 0xd7a3 ? (n - 0xac00) % 28 > 0 : /[0136-8LMNRlmnr]/.test(c); return w + (has ? a : b); }
