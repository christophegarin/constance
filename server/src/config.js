const env = process.env;
const need = (k) => { if (!env[k]) throw new Error(`Variable d'environnement manquante : ${k} (voir .env.example)`); return env[k]; };

export function loadConfig() {
  const publicUrl = new URL(need('PUBLIC_URL'));
  return {
    databaseUrl: env.DATABASE_URL || null, // sinon variables PGHOST, PGUSER, PGPASSWORD, PGDATABASE
    host: env.HOST || '0.0.0.0',
    port: Number(env.PORT || 3000),
    publicUrl: publicUrl.origin,
    secureCookie: publicUrl.protocol === 'https:',
    trustProxy: env.TRUST_PROXY || 'loopback, linklocal, uniquelocal',
    signupOpen: env.SIGNUP_OPEN !== 'false',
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
