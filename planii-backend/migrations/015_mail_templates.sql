-- Textes d'e-mails personnalisés depuis l'espace admin (surcharge des textes par défaut du code, par langue et par clé).
CREATE TABLE IF NOT EXISTS mail_templates (
  lang        text        NOT NULL,
  key         text        NOT NULL,
  text        text        NOT NULL,
  updated_by  text,
  updated_at  timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (lang, key)
);
