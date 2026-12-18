-- Invités extérieurs à Planii (client, prestataire…) : ils reçoivent l'invitation par e-mail avec le .ics.
CREATE TABLE IF NOT EXISTS appointment_guests (
  appointment_id text NOT NULL REFERENCES appointments(id) ON DELETE CASCADE,
  email text NOT NULL,
  PRIMARY KEY (appointment_id, email)
);
