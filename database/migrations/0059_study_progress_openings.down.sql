-- Rollback: apaga as marcações de aberturas/armadilhas assistidas e volta a aceitar só exercício e partida.
DELETE FROM study_progress WHERE kind = 'opening';
ALTER TABLE study_progress DROP CONSTRAINT study_progress_kind_check;
ALTER TABLE study_progress ADD CONSTRAINT study_progress_kind_check
  CHECK (kind IN ('exercise', 'game'));
