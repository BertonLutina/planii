-- Correction d'une adresse saisie sans « @ » à l'inscription (un site web, pas une adresse e-mail).
-- Sans effet si l'ancienne adresse n'existe pas ou si la bonne est déjà prise par un autre compte.
UPDATE users
   SET email = 'queweta.secretariat@gmail.com'
 WHERE lower(email) = 'queweta.secretariat.be'
   AND NOT EXISTS (SELECT 1 FROM users WHERE lower(email) = 'queweta.secretariat@gmail.com');
