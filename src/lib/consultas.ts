import { type Consulta, type CamposConsulta } from './tipos';

// -- API DE CONSULTAS --
// Acceso REST a la tabla 'consultas' de Supabase (mismo estilo que CitasContext).
const URL_BASE = `${import.meta.env.VITE_SUPABASE_URL}/rest/v1/consultas`;
const CLAVE = import.meta.env.VITE_SUPABASE_KEY;

const cabeceras = {
    apikey: CLAVE,
    Authorization: `Bearer ${CLAVE}`,
    'Content-Type': 'application/json',
    Prefer: 'return=representation',
};

const leerLista = async (url: string): Promise<Consulta[]> => {
    const response = await fetch(url, { headers: cabeceras });
    if (!response.ok) throw new Error(await response.text());
    return (await response.json()) as Consulta[];
};

// Todas las consultas (borradores y enviadas) creadas por un médico.
export const obtenerConsultasMedico = (idMedico: string) =>
    leerLista(
        `${URL_BASE}?select=*&id_medico=eq.${encodeURIComponent(idMedico)}&order=created_at.desc`
    );

// Solo las consultas YA ENVIADAS a un paciente (los borradores nunca se le muestran).
export const obtenerConsultasEnviadasPaciente = (idPaciente: string) =>
    leerLista(
        `${URL_BASE}?select=*&id_paciente=eq.${encodeURIComponent(idPaciente)}&enviada=eq.true&order=fecha_envio.desc`
    );

export interface DatosNuevaConsulta extends CamposConsulta {
    id_medico: string;
    id_paciente: string;
    id_cita: string | null;
    enviada: boolean;
}

export const crearConsulta = async (datos: DatosNuevaConsulta): Promise<Consulta> => {
    const body = { ...datos, fecha_envio: datos.enviada ? new Date().toISOString() : null };
    const response = await fetch(URL_BASE, {
        method: 'POST',
        headers: cabeceras,
        body: JSON.stringify(body),
    });
    if (!response.ok) throw new Error(await response.text());
    const filas = (await response.json()) as Consulta[];
    return filas[0];
};

export const actualizarConsulta = async (
    idConsulta: string,
    cambios: Partial<CamposConsulta> & { id_cita?: string | null; enviada?: boolean }
): Promise<Consulta> => {
    const body: Record<string, unknown> = { ...cambios };
    if (cambios.enviada) body.fecha_envio = new Date().toISOString();
    const response = await fetch(`${URL_BASE}?id_consulta=eq.${encodeURIComponent(idConsulta)}`, {
        method: 'PATCH',
        headers: cabeceras,
        body: JSON.stringify(body),
    });
    if (!response.ok) throw new Error(await response.text());
    const filas = (await response.json()) as Consulta[];
    return filas[0];
};
