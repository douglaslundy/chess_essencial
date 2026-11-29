-- Rollback: a popularidade volta a ser calculada na hora (sem perda de dado: a coluna é só um cache).
ALTER TABLE opening_lines DROP COLUMN games;
