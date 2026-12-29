CREATE TABLE users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text NOT NULL UNIQUE CHECK (email = lower(email)),
  password_hash text NOT NULL,
  verified_at timestamptz,
  consent_at timestamptz NOT NULL,
  doctor_email text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE sessions (
  token_hash bytea PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES users ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL
);
CREATE INDEX ON sessions (user_id);
CREATE TABLE email_tokens (
  token_hash bytea PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES users ON DELETE CASCADE,
  purpose text NOT NULL CHECK (purpose IN ('verify', 'reset')),
  expires_at timestamptz NOT NULL
);
CREATE INDEX ON email_tokens (user_id);
CREATE TABLE profiles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users ON DELETE CASCADE,
  is_self boolean NOT NULL DEFAULT false,
  name text NOT NULL,
  sex char(1) NOT NULL CHECK (sex IN ('F', 'M')),
  birth_date date NOT NULL,
  height_cm numeric(4,1) NOT NULL,
  extra_metrics text[] NOT NULL DEFAULT '{}',
  bp_series_start date,
  guardian_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ON profiles (user_id);
CREATE UNIQUE INDEX one_self_profile ON profiles (user_id) WHERE is_self;
CREATE TABLE measurements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id uuid NOT NULL REFERENCES profiles ON DELETE CASCADE,
  kind text NOT NULL,
  value numeric(6,2) NOT NULL,
  value2 numeric(6,2),
  readings jsonb,
  measured_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK ((kind = 'ta') = (value2 IS NOT NULL))
);
CREATE INDEX ON measurements (profile_id, measured_at);
CREATE TABLE reminders (
  profile_id uuid NOT NULL REFERENCES profiles ON DELETE CASCADE,
  kind text NOT NULL,
  enabled boolean NOT NULL,
  schedule jsonb NOT NULL,
  PRIMARY KEY (profile_id, kind)
);
-- Journal des envois au médecin : ce qui est parti, à qui, quand (jamais les valeurs).
CREATE TABLE shares (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users ON DELETE CASCADE,
  profile_id uuid REFERENCES profiles ON DELETE SET NULL,
  recipient text NOT NULL,
  kinds text[] NOT NULL,
  from_date date NOT NULL,
  to_date date NOT NULL,
  sent_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ON shares (user_id, sent_at);
