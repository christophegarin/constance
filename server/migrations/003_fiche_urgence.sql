CREATE TABLE emergency (
  profile_id uuid PRIMARY KEY REFERENCES profiles ON DELETE CASCADE,
  blood text NOT NULL DEFAULT '',
  no_allergy boolean NOT NULL DEFAULT false, -- « aucune connue » est une réponse, le vide n'en est pas une
  allergies text NOT NULL DEFAULT '',
  treatments text NOT NULL DEFAULT '',
  conditions text NOT NULL DEFAULT '',
  devices text NOT NULL DEFAULT '',
  notes text NOT NULL DEFAULT '',
  people jsonb NOT NULL DEFAULT '[]',
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (NOT (no_allergy AND allergies <> ''))
);
