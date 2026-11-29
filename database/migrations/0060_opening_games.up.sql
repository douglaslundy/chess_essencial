-- Quantas partidas da biblioteca chegaram a cada linha (ou a uma sub-variação dela): calculado no import,
-- para as listas de aberturas e armadilhas não somarem 30 mil partidas a cada pedido.
ALTER TABLE opening_lines ADD COLUMN games integer NOT NULL DEFAULT 0;
