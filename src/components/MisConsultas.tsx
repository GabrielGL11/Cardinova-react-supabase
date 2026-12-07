import { useContext, useEffect, useMemo, useState } from 'react';
import { CitasContext } from '../context/CitasContext';
import { useAuth } from '../context/AuthContext';
import { type CitaCompleta, type Consulta } from '../lib/tipos';
import { obtenerConsultasEnviadasPaciente } from '../lib/consultas';
import '../styles/Clinico.css';

const SIN_CITAS: CitaCompleta[] = [];

const SECCIONES: { clave: 'antecedentes' | 'hallazgos' | 'diagnostico' | 'examenes' | 'medicamentos'; titulo: string }[] = [
    { clave: 'diagnostico', titulo: 'Diagnóstico' },
    { clave: 'hallazgos', titulo: 'Hallazgos actuales' },
    { clave: 'examenes', titulo: 'Exámenes' },
    { clave: 'medicamentos', titulo: 'Medicamentos' },
    { clave: 'antecedentes', titulo: 'Antecedentes' },
];

/**
 * Pestaña "Mis Consultas" (solo pacientes).
 * Muestra únicamente las consultas que el médico ya envió; los borradores no aparecen.
 */
export const MisConsultas = () => {
    const context = useContext(CitasContext);
    const { userData } = useAuth();
    const citas = context?.citas ?? SIN_CITAS;

    const [consultas, setConsultas] = useState<Consulta[]>([]);
    const [cargando, setCargando] = useState(true);
    const [error, setError] = useState('');

    const citasPaciente = useMemo(
        () => citas.filter((c) => String(c.pacientes?.id_usuario) === String(userData?.id)),
        [citas, userData]
    );
    const idPaciente = citasPaciente[0]?.id_paciente ?? null;

    useEffect(() => {
        if (!idPaciente) return;
        let activo = true;
        obtenerConsultasEnviadasPaciente(idPaciente)
            .then((datos) => {
                if (!activo) return;
                setConsultas(datos);
                setCargando(false);
            })
            .catch((err) => {
                console.error('Error al cargar consultas:', err);
                if (!activo) return;
                setError('No se pudieron cargar tus consultas.');
                setCargando(false);
            });
        return () => {
            activo = false;
        };
    }, [idPaciente]);

    const nombreMedico = (idMedico: string) => {
        const m = citasPaciente.find((c) => c.id_medico === idMedico)?.medicos;
        return m?.usuarios ? `Dr(a). ${m.usuarios.nombre} ${m.usuarios.apellido}` : 'Médico';
    };

    // Sin citas no hay forma de que tenga consultas
    const sinDatos = !idPaciente;

    return (
        <section className="clinico-contenedor">
            <h2>Mis Consultas</h2>
            <p className="clinico-subtitulo">Diagnósticos, exámenes y medicamentos que tus médicos te enviaron.</p>

            {error && <p className="mensaje-error">{error}</p>}
            {!sinDatos && cargando && <p className="clinico-vacio">Cargando…</p>}
            {(sinDatos || (!cargando && !error && consultas.length === 0)) && (
                <p className="clinico-vacio">Aún no has recibido ninguna consulta.</p>
            )}

            {!sinDatos &&
                consultas.map((c) => (
                    <article key={c.id_consulta} className="tarjeta-consulta">
                        <header>
                            <h3>{nombreMedico(c.id_medico)}</h3>
                            <span>
                                {c.fecha_envio
                                    ? new Date(c.fecha_envio).toLocaleDateString('es-EC', { day: '2-digit', month: 'long', year: 'numeric' })
                                    : ''}
                            </span>
                        </header>
                        {SECCIONES.map((s) => (
                            <div key={s.clave} className="bloque-consulta">
                                <h4>{s.titulo}</h4>
                                <p>{c[s.clave] || 'No indicado'}</p>
                            </div>
                        ))}
                    </article>
                ))}
        </section>
    );
};
