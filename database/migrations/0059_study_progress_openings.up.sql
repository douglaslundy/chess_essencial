-- Aberturas e armadilhas assistidas passam a ficar no banco (antes só no navegador), valendo em qualquer dispositivo.
ALTER TABLE study_progress DROP CONSTRAINT study_progress_kind_check;
ALTER TABLE study_progress ADD CONSTRAINT study_progress_kind_check
  CHECK (kind IN ('exercise', 'game', 'opening'));
