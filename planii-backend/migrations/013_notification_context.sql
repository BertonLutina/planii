-- Qui a agi, sur quoi, et dans quel projet : de quoi afficher « Marie a commenté … ».
ALTER TABLE notifications ADD COLUMN IF NOT EXISTS actor_id text;
ALTER TABLE notifications ADD COLUMN IF NOT EXISTS project_id text;
ALTER TABLE notifications ADD COLUMN IF NOT EXISTS target text;
ALTER TABLE notifications ADD COLUMN IF NOT EXISTS ref_id text;
