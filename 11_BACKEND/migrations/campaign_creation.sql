BEGIN;
ALTER TABLE campaigns ADD COLUMN IF NOT EXISTS hs_campaign_settings jsonb NOT NULL DEFAULT '{}'::jsonb;
ALTER TABLE campaigns ADD COLUMN IF NOT EXISTS hs_creation_request_id uuid;
CREATE UNIQUE INDEX IF NOT EXISTS hs_campaign_code_unique ON campaigns (campaign_code);
CREATE UNIQUE INDEX IF NOT EXISTS hs_campaign_creation_request_unique ON campaigns (dm_user_id, hs_creation_request_id);
COMMIT;
