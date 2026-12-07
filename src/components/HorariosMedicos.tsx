import { useEffect, useMemo, useState } from 'react';
import { type MedicoConUsuario } from '../lib/tipos';
import '../styles/Clinico.css';

const URL_BASE = import.meta.env.VITE_SUPABASE_URL;
const API_KEY = import.meta.env.VITE_SUPABASE_KEY;

const ORDEN_DIAS = ['lunes', 'martes', 'miercoles', 'jueves', 'viernes', 'sabado', 'domingo'];

const normalizar = (texto: string) =>
    texto.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();

const posicionDia = (dia: string) => {
    const i = ORDEN_DIAS.indexOf(normalizar(dia));
    return i === -1 ? ORDEN_DIAS.length : i;
};

// Agrupa los horarios de un médico por día: [{ dia: 'Lunes', horas: ['08:00', '09:00'] }]
const agruparPorDia = (horarios: { dia: string; hora: string }[]) => {
    const mapa = new Map<string, { dia: string; horas: Set<string> }>();
    for (const h of horarios) {
        const clave = normalizar(h.dia);
        const entrada = mapa.get(clave) ?? { dia: h.dia, horas: new Set<string>() };
        entrada.horas.add(h.hora.substring(0, 5));
        mapa.set(clave, entrada);
    }
    return Array.from(mapa.values())
        .map((e) => ({ dia: e.dia, horas: Array.from(e.horas).sort() }))
        .sort((a, b) => posicionDia(a.dia) - posicionDia(b.dia));
};

/**
 * Horarios de atención de TODOS los médicos registrados en la base de datos.
 * Es una vista pública de solo lectura.
 */
export const HorariosMedicos = () => {
    const [medicos, setMedicos] = useState<MedicoConUsuario[]>([]);
    const [cargando, setCargando] = useState(true);
    const [error, setError] = useState('');
    const [busqueda, setBusqueda] = useState('');
    const [especialidad, setEspecialidad] = useState('Todas');

    useEffect(() => {
        let activo = true;
        const select =
            'id_medico,id_usuario,especialidad,ciudad,hospital,usuarios(nombre,apellido),horarios_medico(dia,hora)';
        fetch(`${URL_BASE}/rest/v1/medicos?select=${select}`, {
            headers: { apikey: API_KEY, Authorization: `Bearer ${API_KEY}` },
        })
            .then(async (res) => {
                if (!res.ok) throw new Error(await res.text());
                return (await res.json()) as MedicoConUsuario[];
            })
            .then((data) => {
                if (!activo) return;
                setMedicos(data);
                setCargando(false);
            })
            .catch((err) => {
                console.error('Error al cargar horarios:', err);
                if (!activo) return;
                setError('No se pudieron cargar los horarios. Inténtalo más tarde.');
                setCargando(false);
            });
        return () => {
            activo = false;
        };
    }, []);

    const especialidades = useMemo(
        () => ['Todas', ...Array.from(new Set(medicos.map((m) => m.especialidad).filter(Boolean))).sort()],
        [medicos]
    );

    const visibles = useMemo(() => {
        const q = normalizar(busqueda);
        return medicos
            .filter((m) => especialidad === 'Todas' || m.especialidad === especialidad)
            .filter((m) => {
                if (!q) return true;
                const nombre = `${m.usuarios?.nombre ?? ''} ${m.usuarios?.apellido ?? ''}`;
                return normalizar(nombre).includes(q);
            })
            .sort((a, b) => (a.usuarios?.apellido ?? '').localeCompare(b.usuarios?.apellido ?? ''));
    }, [medicos, busqueda, especialidad]);

    return (
        <section className="clinico-contenedor">
            <h2>Horarios de Atención</h2>
            <p className="clinico-subtitulo">Días y horas en que atiende cada médico registrado en Cardinova.</p>

            <div className="clinico-filtros">
                <div>
                    <label htmlFor="busquedaMedico">Buscar médico</label>
                    <input
                        id="busquedaMedico"
                        type="search"
                        placeholder="Nombre o apellido"
                        value={busqueda}
                        onChange={(e) => setBusqueda(e.target.value)}
                    />
                </div>
                <div>
                    <label htmlFor="filtroEsp">Especialidad</label>
                    <select id="filtroEsp" value={especialidad} onChange={(e) => setEspecialidad(e.target.value)}>
                        {especialidades.map((esp) => (
                            <option key={esp} value={esp}>{esp}</option>
                        ))}
                    </select>
                </div>
            </div>

            {cargando && <p className="clinico-vacio">Cargando horarios…</p>}
            {error && <p className="mensaje-error">{error}</p>}
            {!cargando && !error && visibles.length === 0 && (
                <p className="clinico-vacio">No se encontraron médicos con ese criterio.</p>
            )}

            <div className="horarios-grid">
                {visibles.map((m) => {
                    const dias = agruparPorDia(m.horarios_medico ?? []);
                    return (
                        <article key={m.id_medico} className="tarjeta-horario">
                            <header>
                                <h3>Dr(a). {m.usuarios?.nombre} {m.usuarios?.apellido}</h3>
                                <p className="especialidad">{m.especialidad}</p>
                                <p className="lugar">{[m.hospital, m.ciudad].filter(Boolean).join(' · ')}</p>
                            </header>
                            {dias.length === 0 ? (
                                <p className="clinico-vacio">Sin horarios registrados.</p>
                            ) : (
                                <dl className="lista-dias">
                                    {dias.map((d) => (
                                        <div key={d.dia} className="fila-dia">
                                            <dt>{d.dia}</dt>
                                            <dd>
                                                {d.horas.map((h) => (
                                                    <span key={h} className="chip-hora">{h}</span>
                                                ))}
                                            </dd>
                                        </div>
                                    ))}
                                </dl>
                            )}
                        </article>
                    );
                })}
            </div>
        </section>
    );
};
