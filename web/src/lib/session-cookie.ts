// Sem "server-only": também é lido pelo middleware (edge).
// O prefixo __Host- exige Secure + Path=/ + sem Domain, então só em produção (HTTPS).
export const SESSION_COOKIE = process.env.NODE_ENV === "production" ? "__Host-ts_session" : "ts_session";
export const COMPANY_COOKIE = process.env.NODE_ENV === "production" ? "__Host-ts_company" : "ts_company";
