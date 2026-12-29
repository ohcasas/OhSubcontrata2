// 3B Conecta - prueba de carga y de permisos con k6 (SOLO LECTURA).
// No escribe nada, no envia correos, no toca pagos.
// Variables (las pone el script .ps1, nunca se guardan en el repo):
//   SUPABASE_URL, SUPABASE_ANON_KEY, TEST_EMAIL, TEST_PASSWORD, PERFIL (humo|carga)
import http from 'k6/http';
import { check, group, sleep } from 'k6';

const URL = __ENV.SUPABASE_URL;
const ANON = __ENV.SUPABASE_ANON_KEY;
const EMAIL = __ENV.TEST_EMAIL;
const PASS = __ENV.TEST_PASSWORD;
const PERFIL = __ENV.PERFIL || 'humo';

const perfiles = {
  // 1 usuario virtual, 30 s: comprobar que todo responde
  humo: { vus: 1, duration: '30s' },
  // subida suave hasta 10 usuarios virtuales (prudente para plan gratuito)
  carga: {
    stages: [
      { duration: '30s', target: 5 },
      { duration: '1m', target: 10 },
      { duration: '30s', target: 0 },
    ],
  },
};

export const options = {
  ...perfiles[PERFIL],
  thresholds: {
    http_req_failed: ['rate<0.01'],
    http_req_duration: ['p(95)<800'],
    checks: ['rate>0.99'],
  },
};

// Las respuestas 401/403/404 sin sesion son lo CORRECTO: no cuentan como fallo
const esperadoAnon = http.expectedStatuses({ min: 200, max: 299 }, 401, 403, 404);
const cabAnon = { apikey: ANON, Authorization: `Bearer ${ANON}` };

// Tablas que NUNCA deben devolver datos a alguien sin sesion
const PRIVADAS = ['ajustes_telegram', 'ajustes_pagos', 'pagos', 'chat_mensajes', 'notificaciones', 'obras'];

export function setup() {
  const r = http.post(`${URL}/auth/v1/token?grant_type=password`,
    JSON.stringify({ email: EMAIL, password: PASS }),
    { headers: { apikey: ANON, 'Content-Type': 'application/json' }, responseCallback: http.expectedStatuses({ min: 200, max: 299 }, 400, 401, 422) });
  check(r, { 'login correcto': (x) => x.status === 200 });
  if (r.status !== 200) {
    let motivo = '';
    try { const j = r.json(); motivo = j.error_description || j.msg || j.error_code || j.error || ''; } catch (e) {}
    console.error(`LOGIN FALLIDO: estado ${r.status} - ${motivo}`);
  }
  return { token: r.status === 200 ? r.json('access_token') : null };
}

export default function (d) {
  group('Sin sesion: no se ven datos privados', () => {
    for (const t of PRIVADAS) {
      const r = http.get(`${URL}/rest/v1/${t}?select=*&limit=1`, { headers: cabAnon, responseCallback: esperadoAnon });
      const sinDatos = [401, 403, 404].includes(r.status) || (r.status === 200 && r.body === '[]');
      check(r, { [`${t}: anonimo no ve datos`]: () => sinDatos });
    }
  });

  if (d.token) {
    const cab = { apikey: ANON, Authorization: `Bearer ${d.token}` };
    group('Con sesion: lecturas habituales', () => {
      const a = http.get(`${URL}/rest/v1/obras?select=id&limit=10`, { headers: cab });
      check(a, { 'obras 200': (x) => x.status === 200 });
      const n = http.get(`${URL}/rest/v1/notificaciones?select=id&limit=10`, { headers: cab });
      check(n, { 'notificaciones 200': (x) => x.status === 200 });
      const s = http.get(`${URL}/rest/v1/ajustes_telegram?select=bot_token&limit=1`, { headers: cab, responseCallback: esperadoAnon });
      check(s, { 'ajustes_telegram no expone datos a usuario normal':
        (x) => [401, 403, 404].includes(x.status) || x.body === '[]' });
    });
  }
  sleep(1);
}