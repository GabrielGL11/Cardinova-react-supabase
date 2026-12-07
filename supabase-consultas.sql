-- =====================================================
-- Cardinova: tabla de consultas médicas
-- Ejecutar UNA sola vez en Supabase > SQL Editor
-- =====================================================

-- 1) Tabla
CREATE TABLE IF NOT EXISTS consultas (
  id_consulta  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  id_medico    uuid NOT NULL REFERENCES medicos(id_medico)     ON DELETE CASCADE,
  id_paciente  uuid NOT NULL REFERENCES pacientes(id_paciente) ON DELETE CASCADE,
  id_cita      uuid          REFERENCES citas(id_cita)         ON DELETE SET NULL,
  antecedentes text NOT NULL DEFAULT '',
  hallazgos    text NOT NULL DEFAULT '',
  diagnostico  text NOT NULL DEFAULT '',
  examenes     text NOT NULL DEFAULT '',
  medicamentos text NOT NULL DEFAULT '',
  enviada      boolean NOT NULL DEFAULT false,   -- false = borrador (solo el médico)
  fecha_envio  timestamptz,
  created_at   timestamptz NOT NULL DEFAULT now()
);

-- 2) Índices para que las búsquedas sean rápidas
CREATE INDEX IF NOT EXISTS consultas_medico_idx   ON consultas (id_medico);
CREATE INDEX IF NOT EXISTS consultas_paciente_idx ON consultas (id_paciente) WHERE enviada;

-- 3) Permisos: la app usa la clave pública (anon), igual que con tus otras tablas
ALTER TABLE consultas ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS consultas_todo ON consultas;
CREATE POLICY consultas_todo ON consultas
  FOR ALL TO anon
  USING (true)
  WITH CHECK (true);