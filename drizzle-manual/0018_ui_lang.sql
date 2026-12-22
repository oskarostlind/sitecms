-- Panelens språk per konto (sv eller en). Null = svenska. Bara ett tillägg.
ALTER TABLE users ADD COLUMN IF NOT EXISTS ui_lang text;
