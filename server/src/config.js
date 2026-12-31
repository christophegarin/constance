const env = process.env;
const need = (k) => { if (!env[k]) throw new Error(`Variable d'environnement manquante : ${k} (voir .env.example)`); return env[k]; };

const secret = (k) => { const v = need(k); if (v.length < 32) throw new Error(`${k} doit contenir au moins 32 caractères. Générez-le avec : openssl rand -hex 32`); return v; };

export function loadConfig() {
  const publicUrl = new URL(need('PUBLIC_URL'));
  return {
    databaseUrl: env.DATABASE_URL || null, // sinon variables PGHOST, PGUSER, PGPASSWORD, PGDATABASE
    host: env.HOST || '0.0.0.0',
    port: Number(env.PORT || 3000),
    publicUrl: publicUrl.origin,
    secureCookie: publicUrl.protocol === 'https:',
    trustProxy: env.TRUST_PROXY || 'loopback, linklocal, uniquelocal',
    appSecret: secret('APP_SECRET'),
    // Fermé par défaut : les comptes se créent dans l'administration.
    signupOpen: env.SIGNUP_OPEN === 'true',
    sourceUrl: new URL(env.SOURCE_URL || 'https://github.com/christophegarin/constance').href,
    dailyShares: Number(env.DAILY_SHARES || 10),
    operator: { name: env.OPERATOR_NAME || '', contact: env.OPERATOR_CONTACT || '', hosting: env.OPERATOR_HOSTING || '' },
    mail: {
      from: need('MAIL_FROM'),
      transport: {
        host: need('SMTP_HOST'), port: Number(env.SMTP_PORT || 587), secure: env.SMTP_SECURE === 'true',
        // STARTTLS exigé par défaut : les PDF contiennent des données de santé.
        requireTLS: env.SMTP_SECURE !== 'true' && env.SMTP_ALLOW_PLAINTEXT !== 'true',
        ...(env.SMTP_USER ? { auth: { user: env.SMTP_USER, pass: env.SMTP_PASSWORD || '' } } : {}),
      },
    },
  };
}
