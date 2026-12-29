// 모든 화면에 붙는 보안 머리글. public/_headers와 같은 값인지 test/headers.test.mjs가 확인한다.
export const IMPORTMAP_HASH = "'sha256-6p13ug9Y/2TWPZMF0aIT0xv2TqxNkp62hhuZFDN2uAM='";
export const CSP = `default-src 'self'; script-src 'self' ${IMPORTMAP_HASH}; style-src 'self' 'unsafe-inline'; img-src 'self' blob: data: https://i.pinimg.com; connect-src 'self'; font-src 'self'; frame-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'`;
export const SECURITY = { 'content-security-policy': CSP, 'x-content-type-options': 'nosniff', 'referrer-policy': 'strict-origin-when-cross-origin', 'permissions-policy': 'camera=(), microphone=(), geolocation=()' };
