import { useContext, useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { CitasContext } from '../context/CitasContext';
import { useAuth } from '../context/AuthContext';
import { type CamposConsulta, type CitaCompleta, type Consulta } from '../lib/tipos';
import { actualizarConsulta, crearConsulta, obtenerConsultasMedico } from '../lib/consultas';
import { CamposChips, CamposExamenes, CamposMedicamentos } from './ConsultaCampos';
import '../styles/Clinico.css';

const SIN_CITAS: CitaCompleta[] = [];
const VACIO: CamposConsulta = { antecedentes: '', hallazgos: '', diagnostico: '', examenes: '', medicamentos: '' };

const SECCIONES: { clave: keyof CamposConsulta; titulo: string; ayuda: string }[] = [
    { clave: 'antecedentes', titulo: 'Antecedentes', ayuda: 'Enfermedades previas, alergias, cirugías, antecedentes familiares…' },
    { clave: 'hallazgos', titulo: 'Hallazgos actuales', ayuda: 'Síntomas y signos que presenta el paciente ahora (presión, frecuencia cardíaca, examen físico…).' },
    { clave: 'diagnostico', titulo: 'Diagnóstico', ayuda: 'Diagnóstico de esta consulta.' },
    { clave: 'examenes', titulo: 'Exámenes', ayuda: 'Exámenes que debe realizarse el paciente (laboratorio, imágenes, electrocardiograma…).' },
    { clave: 'medicamentos', titulo: 'Medicamentos', ayuda: 'Medicamento, dosis, frecuencia y duración.' },
];

const SUGERENCIAS: Record<'antecedentes' | 'hallazgos' | 'diagnostico', string[]> = {
    antecedentes: ['Hipertensión', 'Diabetes', 'Gastritis', 'Asma', 'Alergia a medicamentos', 'Alergia alimentaria', 'Cirugías previas', 'Antecedentes familiares de diabetes', 'Antecedentes familiares de hipertensión', 'Tabaquismo', 'Ninguno conocido'],
    hallazgos: ['Fiebre', 'Tos', 'Dolor de cabeza', 'Dolor abdominal', 'Náuseas', 'Vómito', 'Diarrea', 'Mareos', 'Fatiga', 'Dolor en el cuerpo', 'Dolor de garganta', 'Falta de apetito', 'Presión alta', 'Presión baja'],
    diagnostico: ['Gastritis', 'Gripe', 'Infección respiratoria', 'Infección urinaria', 'Hipertensión', 'Diabetes', 'Migraña', 'Gastroenteritis', 'Anemia', 'Alergia', 'Lumbalgia', 'Náuseas', 'Fatiga', 'Dolor en el cuerpo'],
};

const PLACEHOLDER_OTRO: Record<'antecedentes' | 'hallazgos' | 'diagnostico', string> = {
    antecedentes: 'Otro antecedente',
    hallazgos: 'Otro síntoma o hallazgo',
    diagnostico: 'Otro diagnóstico',
};

const camposDe = (c: Consulta): CamposConsulta => ({
    antecedentes: c.antecedentes,
    hallazgos: c.hallazgos,
    diagnostico: c.diagnostico,
    examenes: c.examenes,
    medicamentos: c.medicamentos,
});

const fechaLegible = (iso: string | null) =>
    iso ? new Date(iso).toLocaleDateString('es-EC', { day: '2-digit', month: 'short', year: 'numeric' }) : '';

/**
 * Pestaña "Consulta Médica" (solo médicos).
 * 1) El médico elige un paciente suyo (los que tienen citas con él).
 * 2) Llena el menú: antecedentes, hallazgos actuales, diagnóstico, exámenes y medicamentos.
 * 3) Guarda un borrador o lo ENVÍA: solo entonces el paciente puede verlo.
 */
export const ConsultaMedica = () => {
    const context = useContext(CitasContext);
    const { userData } = useAuth();

    const [consultas, setConsultas] = useState<Consulta[]>([]);
    const [idPacienteSel, setIdPacienteSel] = useState<string | null>(null);
    const [seccion, setSeccion] = useState<keyof CamposConsulta>('antecedentes');
    const [campos, setCampos] = useState<CamposConsulta>(VACIO);
    const [idCita, setIdCita] = useState('');
    const [borradorId, setBorradorId] = useState<string | null>(null);
    const [guardando, setGuardando] = useState(false);
    const [busqueda, setBusqueda] = useState('');
    const [confirmando, setConfirmando] = useState(false);

    const citas = context?.citas ?? SIN_CITAS;

    // Solo las citas de ESTE médico: de ahí salen sus pacientes
    const citasMedico = useMemo(
        () => citas.filter((c) => String(c.medicos?.id_usuario) === String(userData?.id)),
        [citas, userData]
    );
    const idMedico = citasMedico[0]?.id_medico ?? null;

    useEffect(() => {
        if (!idMedico) return;
        let activo = true;
        obtenerConsultasMedico(idMedico)
            .then((datos) => {
                if (activo) setConsultas(datos);
            })
            .catch((err) => {
                console.error('Error al cargar consultas:', err);
                toast.error('No se pudieron cargar las consultas', {
                    description: 'Verifica que la tabla "consultas" exista en Supabase.',
                });
            });
        return () => {
            activo = false;
        };
    }, [idMedico]);

    const pacientes = useMemo(() => {
        const mapa = new Map<string, { id: string; nombre: string; citas: CitaCompleta[] }>();
        for (const c of citasMedico) {
            const u = c.pacientes?.usuarios;
            const entrada = mapa.get(c.id_paciente) ?? {
                id: c.id_paciente,
                nombre: u ? `${u.nombre} ${u.apellido}` : 'Paciente',
                citas: [],
            };
            entrada.citas.push(c);
            mapa.set(c.id_paciente, entrada);
        }
        return Array.from(mapa.values()).sort((a, b) => a.nombre.localeCompare(b.nombre));
    }, [citasMedico]);

    const pacientesVisibles = useMemo(() => {
        const q = busqueda.trim().toLowerCase();
        return q ? pacientes.filter((p) => p.nombre.toLowerCase().includes(q)) : pacientes;
    }, [pacientes, busqueda]);

    const pacienteSel = pacientes.find((p) => p.id === idPacienteSel) ?? null;
    const citasPacienteSel = useMemo(
        () => [...(pacienteSel?.citas ?? [])].sort((a, b) => b.fecha.localeCompare(a.fecha)),
        [pacienteSel]
    );
    // Citas que ya tienen una consulta ENVIADA (se marcan en la lista; al elegirlas se edita esa misma consulta)
    const citasYaAtendidas = useMemo(
        () => new Set(consultas.flatMap((c) => (c.enviada && c.id_cita ? [c.id_cita] : []))),
        [consultas]
    );
    const enviadasPacienteSel = consultas.filter((c) => c.id_paciente === idPacienteSel && c.enviada);
    // ¿Lo que se está llenando es una consulta que YA fue enviada? Entonces se actualiza, no se crea otra
    const editandoEnviada = !!consultas.find((c) => c.id_consulta === borradorId)?.enviada;

    if (!context) return null;

    const recargar = async (): Promise<Consulta[]> => {
        if (!idMedico) return consultas;
        const lista = await obtenerConsultasMedico(idMedico);
        setConsultas(lista);
        return lista;
    };

    // Cita que se sugiere: la más reciente que aún no tiene consulta enviada (si todas la tienen, la más reciente)
    const citaSugerida = (lista: Consulta[], idPaciente: string) => {
        const orden = [...(pacientes.find((p) => p.id === idPaciente)?.citas ?? [])].sort((a, b) =>
            b.fecha.localeCompare(a.fecha)
        );
        const pendiente = orden.find((c) => !lista.some((k) => k.enviada && k.id_cita != null && k.id_cita === c.id_cita));
        return (pendiente ?? orden[0])?.id_cita ?? '';
    };

    // Carga el formulario para una cita: si ya tiene consulta (borrador o enviada) se edita esa; si no, queda nueva
    const aplicarCita = (lista: Consulta[], idPaciente: string, idCitaNueva: string) => {
        const existente = idCitaNueva
            ? lista.find((c) => c.id_paciente === idPaciente && c.id_cita === idCitaNueva) // la más reciente
            : undefined;
        setIdCita(idCitaNueva);
        if (existente) {
            setCampos(camposDe(existente));
            setBorradorId(existente.id_consulta);
        } else {
            // Los antecedentes casi no cambian: se precargan de la última consulta enviada
            const ultimaEnviada = lista.find((c) => c.id_paciente === idPaciente && c.enviada);
            setCampos({ ...VACIO, antecedentes: ultimaEnviada?.antecedentes ?? '' });
            setBorradorId(null);
        }
        setSeccion('antecedentes');
    };

    const seleccionarPaciente = (id: string) => {
        const borrador = consultas.find((c) => c.id_paciente === id && !c.enviada);
        if (borrador) {
            setIdCita(borrador.id_cita ?? '');
            setCampos(camposDe(borrador));
            setBorradorId(borrador.id_consulta);
            setSeccion('antecedentes');
        } else {
            aplicarCita(consultas, id, citaSugerida(consultas, id));
        }
        setIdPacienteSel(id);
    };

    const guardar = async (enviar: boolean, confirmada = false) => {
        if (!idMedico || !idPacienteSel) return;
        const limpios: CamposConsulta = {
            antecedentes: campos.antecedentes.trim(),
            hallazgos: campos.hallazgos.trim(),
            diagnostico: campos.diagnostico.trim(),
            examenes: campos.examenes.trim(),
            medicamentos: campos.medicamentos.trim(),
        };
        if (enviar) {
            if (!limpios.diagnostico) {
                setSeccion('diagnostico');
                toast.error('Falta el diagnóstico', { description: 'Escribe el diagnóstico antes de enviar al paciente.' });
                return;
            }
            // Pide confirmación con la ventana propia (solo la primera vez; al confirmar se vuelve a llamar con 'confirmada')
            if (!confirmada) {
                setConfirmando(true);
                return;
            }
        }

        setConfirmando(false);
        setGuardando(true);
        try {
            const citaAsociada = idCita || null;
            // Una sola consulta por cita: si ya existe una (aunque la lista esté desactualizada), se actualiza esa
            const previa =
                borradorId ??
                (citaAsociada
                    ? consultas.find((c) => c.id_paciente === idPacienteSel && c.id_cita === citaAsociada)?.id_consulta
                    : undefined) ??
                null;
            if (previa) {
                await actualizarConsulta(previa, { ...limpios, id_cita: citaAsociada, enviada: enviar });
            } else {
                const creada = await crearConsulta({
                    ...limpios,
                    id_medico: idMedico,
                    id_paciente: idPacienteSel,
                    id_cita: citaAsociada,
                    enviada: enviar,
                });
                if (!enviar) setBorradorId(creada.id_consulta);
            }
            const lista = await recargar();

            if (enviar) {
                toast.success(editandoEnviada ? 'Consulta actualizada' : 'Consulta enviada', {
                    description: `${pacienteSel?.nombre} ya puede ver la ${editandoEnviada ? 'versión actualizada' : 'consulta'} en su cuenta.`,
                });
                // Tras enviar, se pasa a la siguiente cita pendiente; si se estaba editando, se queda en la misma
                aplicarCita(lista, idPacienteSel, editandoEnviada ? idCita : citaSugerida(lista, idPacienteSel));
            } else {
                setCampos(limpios);
                toast.success('Borrador guardado', { description: 'El paciente aún no lo puede ver.' });
            }
        } catch (err) {
            console.error('Error al guardar consulta:', err);
            toast.error('No se pudo guardar la consulta');
        } finally {
            setGuardando(false);
        }
    };

    const cambiarCampo = (v: string) => setCampos((prev) => ({ ...prev, [seccion]: v }));
    const claveCampo = `${idPacienteSel}-${borradorId ?? 'nuevo'}-${seccion}`;
    const seccionActual = SECCIONES.find((s) => s.clave === seccion) ?? SECCIONES[0];

    return (
        <section className="clinico-contenedor">
            <h2>Consulta Médica</h2>
            <p className="clinico-subtitulo">Selecciona un paciente, completa la consulta y envíasela.</p>

            <div className="consulta-layout">
                <aside className="consulta-pacientes" aria-label="Pacientes">
                    <h3>Mis pacientes ({pacientes.length})</h3>
                    <input
                        type="search"
                        placeholder="Buscar paciente"
                        aria-label="Buscar paciente"
                        value={busqueda}
                        onChange={(e) => setBusqueda(e.target.value)}
                    />
                    {pacientes.length === 0 && (
                        <p className="clinico-vacio">Aún no tienes pacientes con citas agendadas.</p>
                    )}
                    <ul>
                        {pacientesVisibles.map((p) => {
                            const tieneBorrador = consultas.some((c) => c.id_paciente === p.id && !c.enviada);
                            return (
                                <li key={p.id}>
                                    <button
                                        type="button"
                                        className={p.id === idPacienteSel ? 'paciente-item activo' : 'paciente-item'}
                                        onClick={() => seleccionarPaciente(p.id)}
                                    >
                                        <span>{p.nombre}</span>
                                        <small>
                                            {p.citas.length} cita(s){tieneBorrador ? ' · borrador' : ''}
                                        </small>
                                    </button>
                                </li>
                            );
                        })}
                    </ul>
                </aside>

                <div className="consulta-panel">
                    {!pacienteSel ? (
                        <p className="clinico-vacio">← Elige un paciente para empezar la consulta.</p>
                    ) : (
                        <>
                            <h3>Paciente: {pacienteSel.nombre}</h3>

                            <div className="grupo-selector">
                                <label htmlFor="citaAsociada">Cita asociada</label>
                                <select
                                    id="citaAsociada"
                                    value={idCita}
                                    onChange={(e) => aplicarCita(consultas, idPacienteSel ?? '', e.target.value)}
                                >
                                    <option value="">Sin cita asociada</option>
                                    {citasPacienteSel.map((c) => (
                                        <option key={c.id_cita} value={c.id_cita}>
                                            {c.fecha} {c.hora?.substring(0, 5)} — {c.motivo} ({c.estado})
                                            {citasYaAtendidas.has(c.id_cita ?? '') ? ' ✔ consulta enviada' : ''}
                                        </option>
                                    ))}
                                </select>
                                {editandoEnviada && (
                                    <p className="aviso-edicion">
                                        Esta cita ya tiene una consulta enviada. Estás editándola: al guardar se actualiza la misma, no se crea otra.
                                    </p>
                                )}
                            </div>

                            <div className="menu-consulta" role="tablist" aria-label="Secciones de la consulta">
                                {SECCIONES.map((s) => (
                                    <button
                                        key={s.clave}
                                        type="button"
                                        role="tab"
                                        aria-selected={s.clave === seccion}
                                        className={s.clave === seccion ? 'tab-consulta activo' : 'tab-consulta'}
                                        onClick={() => setSeccion(s.clave)}
                                    >
                                        {s.titulo}
                                        {campos[s.clave].trim() && <span className="punto-lleno" title="Tiene contenido" />}
                                    </button>
                                ))}
                            </div>

                            <div className="grupo-selector" role="tabpanel">
                                <p className="titulo-campo">{seccionActual.titulo}</p>
                                {seccion === 'examenes' ? (
                                    <CamposExamenes key={claveCampo} valor={campos.examenes} onChange={cambiarCampo} />
                                ) : seccion === 'medicamentos' ? (
                                    <CamposMedicamentos key={claveCampo} valor={campos.medicamentos} onChange={cambiarCampo} />
                                ) : (
                                    <CamposChips
                                        key={claveCampo}
                                        valor={campos[seccion]}
                                        onChange={cambiarCampo}
                                        sugerencias={SUGERENCIAS[seccion]}
                                        placeholderOtro={PLACEHOLDER_OTRO[seccion]}
                                    />
                                )}
                            </div>

                            <div className="acciones-modal">
                                {!editandoEnviada && (
                                    <button type="button" className="boton-volver" disabled={guardando} onClick={() => guardar(false)}>
                                        Guardar borrador
                                    </button>
                                )}
                                <button type="button" className="boton-registro" disabled={guardando} onClick={() => guardar(true)}>
                                    {editandoEnviada ? 'Guardar cambios' : 'Enviar al paciente'}
                                </button>
                            </div>

                            {confirmando && (
                                <div className="modal-confirmar-fondo" onClick={() => setConfirmando(false)}>
                                    <div
                                        className="modal-confirmar"
                                        role="dialog"
                                        aria-modal="true"
                                        aria-labelledby="tituloConfirmar"
                                        onClick={(e) => e.stopPropagation()}
                                    >
                                        <h3 id="tituloConfirmar">{editandoEnviada ? 'Guardar cambios' : 'Enviar consulta'}</h3>
                                        <p>
                                            {editandoEnviada ? (
                                                <>El paciente <strong>{pacienteSel?.nombre}</strong> verá la consulta actualizada. ¿Continuar?</>
                                            ) : (
                                                <>¿Enviar esta consulta a <strong>{pacienteSel?.nombre}</strong>? Podrás editarla después desde esta misma cita.</>
                                            )}
                                        </p>
                                        <div className="acciones-modal">
                                            <button type="button" className="boton-volver" onClick={() => setConfirmando(false)}>
                                                Cancelar
                                            </button>
                                            <button type="button" className="boton-registro" autoFocus onClick={() => guardar(true, true)}>
                                                {editandoEnviada ? 'Sí, guardar' : 'Sí, enviar'}
                                            </button>
                                        </div>
                                    </div>
                                </div>
                            )}

                            {enviadasPacienteSel.length > 0 && (
                                <div className="consultas-previas">
                                    <h4>Consultas ya enviadas</h4>
                                    {enviadasPacienteSel.map((c) => (
                                        <details key={c.id_consulta}>
                                            <summary>
                                                {fechaLegible(c.fecha_envio)} — {c.diagnostico}
                                            </summary>
                                            {SECCIONES.map((s) => (
                                                <p key={s.clave}>
                                                    <strong>{s.titulo}:</strong> {c[s.clave] || '—'}
                                                </p>
                                            ))}
                                        </details>
                                    ))}
                                </div>
                            )}
                        </>
                    )}
                </div>
            </div>
        </section>
    );
};