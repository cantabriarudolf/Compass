-- Carga inicial: cierre explícito del administrador (bloquea importadores).
ALTER TABLE "Comunidad" ADD COLUMN "cargaInicialCompletada" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "Comunidad" ADD COLUMN "cargaInicialCompletadaEn" DATETIME;
