ALTER TABLE users
  ALTER password_hash DROP NOT NULL, -- compte créé par un admin, mot de passe pas encore choisi
  ALTER consent_at DROP NOT NULL,
  ADD role text NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'admin')),
  ADD invited_at timestamptz,
  ADD suspended_at timestamptz,
  ADD totp_secret bytea, -- chiffré avec APP_SECRET
  ADD totp_enabled_at timestamptz,
  ADD totp_last_step bigint NOT NULL DEFAULT 0,
  ADD mfa_fails int NOT NULL DEFAULT 0,
  ADD mfa_fail_at timestamptz;
ALTER TABLE email_tokens DROP CONSTRAINT email_tokens_purpose_check;
ALTER TABLE email_tokens ADD CONSTRAINT email_tokens_purpose_check CHECK (purpose IN ('verify', 'reset', 'invite', 'mfa'));
CREATE TABLE recovery_codes (
  user_id uuid NOT NULL REFERENCES users ON DELETE CASCADE,
  code_hash bytea NOT NULL,
  PRIMARY KEY (user_id, code_hash)
);
-- Journal de connexion, effacé après 6 mois.
CREATE TABLE logins (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES users ON DELETE CASCADE,
  at timestamptz NOT NULL DEFAULT now(),
  ip text NOT NULL,
  client text NOT NULL,
  ok boolean NOT NULL
);
CREATE INDEX ON logins (user_id, at DESC);
-- Compteurs d'usage anonymes : aucun lien avec un compte.
CREATE TABLE usage_daily (day date NOT NULL, event text NOT NULL, n int NOT NULL, PRIMARY KEY (day, event));
CREATE TABLE admin_log (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  at timestamptz NOT NULL DEFAULT now(),
  admin_email text NOT NULL,
  action text NOT NULL,
  target text NOT NULL
);

ALTER TABLE profiles
  DROP extra_metrics,
  ADD bp_target_sys smallint,
  ADD bp_target_dia smallint,
  ADD bp_target_ack_at timestamptz,
  ADD CHECK ((bp_target_sys IS NULL) = (bp_target_dia IS NULL) AND (bp_target_sys IS NULL) = (bp_target_ack_at IS NULL));
CREATE INDEX ON measurements (created_at);

CREATE TABLE contacts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id uuid NOT NULL REFERENCES profiles ON DELETE CASCADE,
  role text NOT NULL,
  name text NOT NULL,
  phone text NOT NULL DEFAULT '',
  email text NOT NULL DEFAULT '',
  address text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ON contacts (profile_id);
CREATE TABLE prevention (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id uuid NOT NULL REFERENCES profiles ON DELETE CASCADE,
  kind text NOT NULL,
  title text NOT NULL,
  last_on date,
  every_months int CHECK (every_months BETWEEN 1 AND 240),
  appointment_on date,
  remind boolean NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ON prevention (profile_id);
CREATE UNIQUE INDEX one_prevention_per_kind ON prevention (profile_id, kind) WHERE kind <> 'autre';
CREATE TABLE vaccinations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id uuid NOT NULL REFERENCES profiles ON DELETE CASCADE,
  vaccine text NOT NULL,
  given_on date NOT NULL,
  product text NOT NULL DEFAULT '',
  lot text NOT NULL DEFAULT '',
  practitioner text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ON vaccinations (profile_id, given_on);
