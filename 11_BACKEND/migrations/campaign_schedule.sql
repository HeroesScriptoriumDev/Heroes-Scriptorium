BEGIN;
CREATE TABLE IF NOT EXISTS hs_campaign_sessions (
  id serial PRIMARY KEY,
  campaign_id integer NOT NULL REFERENCES campaigns(id) ON DELETE CASCADE,
  created_by integer REFERENCES users(id) ON DELETE SET NULL,
  title varchar(120) NOT NULL CHECK (length(trim(title)) > 0),
  description text NOT NULL DEFAULT '' CHECK (length(description) <= 4000),
  kind varchar(20) NOT NULL DEFAULT 'session' CHECK (kind IN ('session','oneshot','roleplay','other')),
  starts_at timestamptz NOT NULL,
  ends_at timestamptz NOT NULL,
  status varchar(20) NOT NULL DEFAULT 'scheduled' CHECK (status IN ('scheduled','cancelled')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (ends_at > starts_at)
);
CREATE INDEX IF NOT EXISTS hs_campaign_sessions_campaign_start ON hs_campaign_sessions(campaign_id, starts_at);
CREATE TABLE IF NOT EXISTS hs_session_rsvps (
  session_id integer NOT NULL REFERENCES hs_campaign_sessions(id) ON DELETE CASCADE,
  user_id integer NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  response varchar(20) NOT NULL CHECK (response IN ('going','maybe','declined')),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY(session_id,user_id)
);
COMMIT;
