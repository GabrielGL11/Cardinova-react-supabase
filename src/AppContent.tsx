import { useContext } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { Toaster, toast } from 'sonner';
import { CitasContext } from './context/CitasContext';
import { useAuth } from './context/AuthContext';
import { FormularioCita } from './components/FormularioCita';
import { MisRegistros } from './components/MisRegistros';
import DetalleCita from './components/DetalleCita';
import Proximamente from './components/Proximamente';
import { type CitaCompleta } from './lib/tipos';
import { Home } from './layout/Home';
import { Login } from './layout/Login';
import { RegistroPaciente } from './layout/RegistroPaciente';
import { Equipo } from './layout/Equipo';
import { HorariosMedicos } from './components/HorariosMedicos';
import { ConsultaMedica } from './components/ConsultaMedica';
import { MisConsultas } from './components/MisConsultas';

export function AppContent() {
    const context = useContext(CitasContext);
    const { isLoggedIn, userData } = useAuth();

    if (!context) return null;
    const { citas, agregarCita, actualizarCita, citaEditando, setCitaEditando } = context;

    const citaEnEdicion = citaEditando as CitaCompleta | null;

    const normalizar = (texto: string) =>
        texto.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();

    const esDiaValido = (fechaSeleccionada: string, cita: CitaCompleta) => {
        const horarios = cita.medicos?.horarios_medico || [];
        if (horarios.length === 0) return false;

        const fechaObj = new Date(fechaSeleccionada.replace(/-/g, '/'));
        const diaNombre = fechaObj.toLocaleDateString('es-ES', { weekday: 'long' });

        return horarios.some(h => normalizar(h.dia) === normalizar(diaNombre));
    };

    const getHorariosDisponibles = (cita: CitaCompleta) => {
        const horarios = cita.medicos?.horarios_medico || [];
        const fechaObj = new Date(cita.fecha.replace(/-/g, '/'));
        const diaNombre = fechaObj.toLocaleDateString('es-ES', { weekday: 'long' });

        return horarios
            .filter(h => normalizar(h.dia) === normalizar(diaNombre))
            .map(h => h.hora)
            .filter((hora: string) =>
                !citas.some(c =>
                    c.id_medico === cita.id_medico &&
                    c.fecha === cita.fecha &&
                    c.hora === hora &&
                    c.id_cita !== cita.id_cita &&
                    (c.estado === 'Programada' || c.estado === 'Completada')
                )
            );
    };

    const guardarEdicion = async () => {
        if (citaEnEdicion) {
            if (!citaEnEdicion.fecha || !citaEnEdicion.hora) {
                toast.error("Error", { description: "Seleccione fecha y hora válidas." });
                return;
            }
            await actualizarCita(citaEnEdicion);
            toast.success("Éxito", { description: "Cita actualizada correctamente." });
        }
    };

    return (
        <>
            <Toaster richColors position="top-right" />

            <Routes>
                <Route path="/" element={<Home />} />
                <Route path="/login" element={<Login />} />
                <Route path="/registro" element={<RegistroPaciente />} />
                <Route path="/paciente/agendamiento" element={isLoggedIn && userData?.rol === 'paciente' ? <FormularioCita onGuardar={agregarCita} citas={citas} usuarioActual={userData} buscarPacienteExterno={async() => null} /> : <Navigate to="/login" />} />
                <Route path="/paciente/mis-registros" element={isLoggedIn && userData?.rol === 'paciente' ? <MisRegistros/> : <Navigate to="/login" />} />
                <Route path="/paciente/mis-registros/:id" element={isLoggedIn && userData?.rol === 'paciente' ? <DetalleCita /> : <Navigate to="/login" />} />
                <Route path="/medico/mis-registros" element={isLoggedIn && userData?.rol === 'medico' ? <MisRegistros /> : <Navigate to="/login" />} />
                <Route path="/medico/mis-registros/:id" element={isLoggedIn && userData?.rol === 'medico' ? <DetalleCita /> : <Navigate to="/login" />} />

                {/* Horarios de todos los médicos (público) */}
                <Route path="/horarios" element={<HorariosMedicos />} />

                {/* Consulta médica: el médico la llena y la envía; el paciente solo la recibe */}
                <Route path="/consulta" element={
                    !isLoggedIn ? <Navigate to="/login" /> :
                    userData?.rol === 'medico' ? <Navigate to="/medico/consulta" replace /> :
                    <Navigate to="/paciente/consultas" replace />
                } />
                <Route path="/medico/consulta" element={isLoggedIn && userData?.rol === 'medico' ? <ConsultaMedica /> : <Navigate to="/login" />} />
                <Route path="/paciente/consultas" element={isLoggedIn && userData?.rol === 'paciente' ? <MisConsultas /> : <Navigate to="/login" />} />

                {/* Rutas antiguas: se redirigen para no romper enlaces guardados */}
                <Route path="/cita" element={<Navigate to="/horarios" replace />} />
                <Route path="/recomendacion" element={<Navigate to="/consulta" replace />} />
                <Route path="/sugerencias" element={<Proximamente titulo="Sugerencias" />} />
                <Route path="/equipo" element={<Equipo />} />
                <Route path="*" element={<Proximamente titulo="Página no encontrada" />} />
            </Routes>

            {citaEnEdicion && (
                <div className="modal-overlay">
                    <div className="modal-contenido">
                        <h3>Editar Cita</h3>

                        <div className="aviso-dias">
                            <strong>Atiende:</strong> {citaEnEdicion.medicos?.horarios_medico && citaEnEdicion.medicos.horarios_medico.length > 0
                                ? Array.from(new Set(citaEnEdicion.medicos.horarios_medico.map(h => h.dia))).join(', ')
                                : 'Cargando disponibilidad...'}
                        </div>

                        <div className="grupo-selector">
                            <label htmlFor="fechaCita">Fecha:</label>
                            <input
                                id="fechaCita"
                                type="date"
                                value={citaEnEdicion.fecha ? citaEnEdicion.fecha.split('T')[0] : ''}
                                onChange={(e) => {
                                    if (esDiaValido(e.target.value, citaEnEdicion)) {
                                        setCitaEditando({...citaEnEdicion, fecha: e.target.value, hora: ''});
                                    } else {
                                        toast.error("Día no disponible", { description: "El médico no atiende este día."});
                                    }
                                }}
                            />
                        </div>

                        <div className="grupo-selector">
                            <label htmlFor="horaCita">Hora:</label>
                            <select
                                id="horaCita"
                                value={citaEnEdicion.hora}
                                onChange={(e) => setCitaEditando({...citaEnEdicion, hora: e.target.value})}
                                disabled={!citaEnEdicion.fecha || !esDiaValido(citaEnEdicion.fecha, citaEnEdicion)}
                            >
                                <option value="">Seleccione hora</option>
                                {getHorariosDisponibles(citaEnEdicion).map((h: string) => (
                                    <option key={h} value={h}>{h.substring(0, 5)}</option>
                                ))}
                            </select>
                        </div>

                        <div className="acciones-modal">
                            <button
                                type="button"
                                className="boton-registro"
                                onClick={async () => {
                                    await guardarEdicion();
                                    setCitaEditando(null);
                                }}
                            >
                                Guardar Cambios
                            </button>
                            <button
                                type="button"
                                className="boton-volver"
                                onClick={() => setCitaEditando(null)}
                            >
                                Cancelar
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </>
    );
}