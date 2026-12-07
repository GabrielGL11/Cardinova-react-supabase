import { useState } from 'react';

/**
 * Campos de la Consulta Médica con opciones para seleccionar (etiquetas).
 * Todo se guarda como TEXTO (una línea por elemento) en las mismas columnas de 'consultas',
 * así no hay que cambiar la base de datos y el paciente lo ve como lista normal.
 */

const lineas = (valor: string) =>
    valor
        .split('\n')
        .map((l) => l.trim())
        .filter(Boolean);

const mismo = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

/* ------------------------------------------------------------------ */
/* Etiquetas simples: antecedentes, hallazgos y diagnóstico            */
/* ------------------------------------------------------------------ */

interface PropsChips {
    valor: string;
    onChange: (valor: string) => void;
    sugerencias: string[];
    placeholderOtro: string;
}

export const CamposChips = ({ valor, onChange, sugerencias, placeholderOtro }: PropsChips) => {
    const [otro, setOtro] = useState('');
    const items = lineas(valor);
    const tiene = (s: string) => items.some((i) => mismo(i, s));
    const personalizados = items.filter((i) => !sugerencias.some((s) => mismo(s, i)));

    const alternar = (s: string) =>
        onChange((tiene(s) ? items.filter((i) => !mismo(i, s)) : [...items, s]).join('\n'));

    const agregarOtro = () => {
        const texto = otro.trim();
        if (!texto) return;
        if (!tiene(texto)) onChange([...items, texto].join('\n'));
        setOtro('');
    };

    return (
        <div>
            <p className="ayuda-campo">Toca para seleccionar. Si no está en la lista, agrégalo abajo.</p>
            <div className="chips-contenedor">
                {sugerencias.map((s) => (
                    <button
                        key={s}
                        type="button"
                        className="chip-opcion"
                        aria-pressed={tiene(s)}
                        onClick={() => alternar(s)}
                    >
                        {s}
                    </button>
                ))}
                {personalizados.map((p) => (
                    <button
                        key={p}
                        type="button"
                        className="chip-opcion"
                        aria-pressed="true"
                        title="Quitar"
                        onClick={() => alternar(p)}
                    >
                        {p} ✕
                    </button>
                ))}
            </div>
            <div className="fila-otro">
                <input
                    type="text"
                    value={otro}
                    maxLength={120}
                    placeholder={placeholderOtro}
                    aria-label={placeholderOtro}
                    onChange={(e) => setOtro(e.target.value)}
                    onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                            e.preventDefault();
                            agregarOtro();
                        }
                    }}
                />
                <button type="button" className="boton-agregar" onClick={agregarOtro}>
                    + Agregar
                </button>
            </div>
        </div>
    );
};

/* ------------------------------------------------------------------ */
/* Exámenes: tipo de examen + ¿en ayunas o no?                         */
/* ------------------------------------------------------------------ */

type Ayuno = '' | 'en ayunas' | 'sin ayunas';

interface ItemExamen {
    nombre: string;
    ayuno: Ayuno;
}

const EXAMENES: { nombre: string; ayuno: Ayuno }[] = [
    { nombre: 'Examen general (biometría y orina)', ayuno: '' },
    { nombre: 'Examen de sangre', ayuno: 'en ayunas' },
    { nombre: 'Glucosa', ayuno: 'en ayunas' },
    { nombre: 'Perfil lipídico (colesterol y triglicéridos)', ayuno: 'en ayunas' },
    { nombre: 'Función hepática y renal', ayuno: 'en ayunas' },
    { nombre: 'Examen de orina', ayuno: '' },
    { nombre: 'Examen de heces', ayuno: '' },
    { nombre: 'Rayos X de tórax', ayuno: '' },
    { nombre: 'Ecografía abdominal', ayuno: 'en ayunas' },
    { nombre: 'Electrocardiograma', ayuno: '' },
];

const SEP = ' — ';

const leerExamenes = (valor: string): ItemExamen[] =>
    lineas(valor).map((l) => {
        const [nombre, resto] = l.split(SEP);
        if (resto === 'en ayunas' || resto === 'sin ayunas') return { nombre, ayuno: resto };
        return { nombre: l, ayuno: '' };
    });

const escribirExamenes = (items: ItemExamen[]) =>
    items
        .filter((i) => i.nombre.trim())
        .map((i) => (i.ayuno ? `${i.nombre.trim()}${SEP}${i.ayuno}` : i.nombre.trim()))
        .join('\n');

interface PropsLista {
    valor: string;
    onChange: (valor: string) => void;
}

export const CamposExamenes = ({ valor, onChange }: PropsLista) => {
    const [items, setItems] = useState<ItemExamen[]>(() => leerExamenes(valor));
    const [otro, setOtro] = useState('');

    const actualizar = (nuevos: ItemExamen[]) => {
        setItems(nuevos);
        onChange(escribirExamenes(nuevos));
    };
    const tiene = (nombre: string) => items.some((i) => mismo(i.nombre, nombre));

    const alternar = (e: { nombre: string; ayuno: Ayuno }) =>
        actualizar(tiene(e.nombre) ? items.filter((i) => !mismo(i.nombre, e.nombre)) : [...items, { ...e }]);

    const agregarOtro = () => {
        const texto = otro.trim();
        if (!texto) return;
        if (!tiene(texto)) actualizar([...items, { nombre: texto, ayuno: '' }]);
        setOtro('');
    };

    const personalizados = items.filter((i) => !EXAMENES.some((e) => mismo(e.nombre, i.nombre)));

    return (
        <div>
            <p className="ayuda-campo">Elige los exámenes y marca si el paciente debe ir en ayunas o no.</p>
            <div className="chips-contenedor">
                {EXAMENES.map((e) => (
                    <button
                        key={e.nombre}
                        type="button"
                        className="chip-opcion"
                        aria-pressed={tiene(e.nombre)}
                        onClick={() => alternar(e)}
                    >
                        {e.nombre}
                    </button>
                ))}
            </div>
            <div className="fila-otro">
                <input
                    type="text"
                    value={otro}
                    maxLength={120}
                    placeholder="Otro examen (ej. Tomografía)"
                    aria-label="Otro examen"
                    onChange={(e) => setOtro(e.target.value)}
                    onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                            e.preventDefault();
                            agregarOtro();
                        }
                    }}
                />
                <button type="button" className="boton-agregar" onClick={agregarOtro}>
                    + Agregar
                </button>
            </div>

            {items.length > 0 && (
                <ul className="lista-seleccion">
                    {[...items.filter((i) => !personalizados.includes(i)), ...personalizados].map((i) => (
                        <li key={i.nombre} className="fila-item">
                            <span className="item-nombre">{i.nombre}</span>
                            <select
                                aria-label={`Ayuno para ${i.nombre}`}
                                value={i.ayuno}
                                onChange={(e) =>
                                    actualizar(items.map((x) => (x === i ? { ...x, ayuno: e.target.value as Ayuno } : x)))
                                }
                            >
                                <option value="">Sin indicación</option>
                                <option value="en ayunas">En ayunas</option>
                                <option value="sin ayunas">Sin ayunas</option>
                            </select>
                            <button
                                type="button"
                                className="boton-quitar"
                                aria-label={`Quitar ${i.nombre}`}
                                onClick={() => actualizar(items.filter((x) => x !== i))}
                            >
                                ✕
                            </button>
                        </li>
                    ))}
                </ul>
            )}
        </div>
    );
};

/* ------------------------------------------------------------------ */
/* Medicamentos: nombre + cantidad (dosis) + frecuencia + duración     */
/* ------------------------------------------------------------------ */

interface ItemMedicamento {
    nombre: string;
    dosis: string;
    frecuencia: string;
    duracion: string;
}

const MEDICAMENTOS: { nombre: string; dosis: string[] }[] = [
    { nombre: 'Paracetamol', dosis: ['500 mg', '1 g'] },
    { nombre: 'Ibuprofeno', dosis: ['400 mg', '600 mg'] },
    { nombre: 'Omeprazol', dosis: ['20 mg', '40 mg'] },
    { nombre: 'Amoxicilina', dosis: ['500 mg', '875 mg'] },
    { nombre: 'Loratadina', dosis: ['10 mg'] },
    { nombre: 'Metformina', dosis: ['500 mg', '850 mg', '1 g'] },
    { nombre: 'Losartán', dosis: ['50 mg', '100 mg'] },
    { nombre: 'Suero oral', dosis: ['1 sobre', '500 ml'] },
    { nombre: 'Complejo B', dosis: ['1 tableta', '1 ampolla'] },
];

const FRECUENCIAS = ['cada 6 horas', 'cada 8 horas', 'cada 12 horas', 'cada 24 horas', 'solo si hay dolor', 'antes de dormir'];
const DURACIONES = ['3 días', '5 días', '7 días', '10 días', '15 días', '1 mes'];
const SEP_PARTES = ' · ';

const leerMedicamentos = (valor: string): ItemMedicamento[] =>
    lineas(valor).map((l) => {
        const [nombre, resto] = l.split(SEP);
        const item: ItemMedicamento = { nombre: resto === undefined ? l : nombre, dosis: '', frecuencia: '', duracion: '' };
        if (resto !== undefined) {
            for (const parte of resto.split(SEP_PARTES).map((p) => p.trim()).filter(Boolean)) {
                if (parte.startsWith('por ')) item.duracion = parte.slice(4);
                else if (FRECUENCIAS.includes(parte) || parte.startsWith('cada ')) item.frecuencia = parte;
                else item.dosis = parte;
            }
        }
        return item;
    });

const escribirMedicamentos = (items: ItemMedicamento[]) =>
    items
        .filter((i) => i.nombre.trim())
        .map((i) => {
            const partes = [
                i.dosis.trim(),
                i.frecuencia.trim(),
                i.duracion.trim() ? `por ${i.duracion.trim()}` : '',
            ].filter(Boolean);
            return partes.length ? `${i.nombre.trim()}${SEP}${partes.join(SEP_PARTES)}` : i.nombre.trim();
        })
        .join('\n');

export const CamposMedicamentos = ({ valor, onChange }: PropsLista) => {
    const [items, setItems] = useState<ItemMedicamento[]>(() => leerMedicamentos(valor));
    const [otro, setOtro] = useState('');

    const actualizar = (nuevos: ItemMedicamento[]) => {
        setItems(nuevos);
        onChange(escribirMedicamentos(nuevos));
    };
    const tiene = (nombre: string) => items.some((i) => mismo(i.nombre, nombre));

    const alternar = (m: { nombre: string; dosis: string[] }) =>
        actualizar(
            tiene(m.nombre)
                ? items.filter((i) => !mismo(i.nombre, m.nombre))
                : [...items, { nombre: m.nombre, dosis: m.dosis[0] ?? '', frecuencia: 'cada 8 horas', duracion: '5 días' }]
        );

    const agregarOtro = () => {
        const texto = otro.trim();
        if (!texto) return;
        if (!tiene(texto)) actualizar([...items, { nombre: texto, dosis: '', frecuencia: '', duracion: '' }]);
        setOtro('');
    };

    const cambiar = (item: ItemMedicamento, campo: keyof ItemMedicamento, v: string) =>
        actualizar(items.map((x) => (x === item ? { ...x, [campo]: v } : x)));

    return (
        <div>
            <p className="ayuda-campo">Elige el medicamento y ajusta la cantidad, cada cuánto y por cuántos días.</p>
            <div className="chips-contenedor">
                {MEDICAMENTOS.map((m) => (
                    <button
                        key={m.nombre}
                        type="button"
                        className="chip-opcion"
                        aria-pressed={tiene(m.nombre)}
                        onClick={() => alternar(m)}
                    >
                        {m.nombre}
                    </button>
                ))}
            </div>
            <div className="fila-otro">
                <input
                    type="text"
                    value={otro}
                    maxLength={120}
                    placeholder="Otro medicamento"
                    aria-label="Otro medicamento"
                    onChange={(e) => setOtro(e.target.value)}
                    onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                            e.preventDefault();
                            agregarOtro();
                        }
                    }}
                />
                <button type="button" className="boton-agregar" onClick={agregarOtro}>
                    + Agregar
                </button>
            </div>

            {items.length > 0 && (
                <ul className="lista-seleccion">
                    {items.map((i, idx) => {
                        const sugeridas = MEDICAMENTOS.find((m) => mismo(m.nombre, i.nombre))?.dosis ?? [];
                        const idLista = `dosis-${idx}`;
                        return (
                            <li key={i.nombre} className="fila-item fila-medicamento">
                                <span className="item-nombre">{i.nombre}</span>
                                <label className="mini-campo">
                                    Cantidad
                                    <input
                                        type="text"
                                        list={idLista}
                                        value={i.dosis}
                                        maxLength={40}
                                        placeholder="500 mg, 1 g…"
                                        onChange={(e) => cambiar(i, 'dosis', e.target.value)}
                                    />
                                    <datalist id={idLista}>
                                        {sugeridas.map((d) => (
                                            <option key={d} value={d} />
                                        ))}
                                    </datalist>
                                </label>
                                <label className="mini-campo">
                                    Cada cuánto
                                    <select value={i.frecuencia} onChange={(e) => cambiar(i, 'frecuencia', e.target.value)}>
                                        <option value="">—</option>
                                        {FRECUENCIAS.map((f) => (
                                            <option key={f} value={f}>
                                                {f}
                                            </option>
                                        ))}
                                    </select>
                                </label>
                                <label className="mini-campo">
                                    Duración
                                    <input
                                        type="text"
                                        list="duraciones-med"
                                        value={i.duracion}
                                        maxLength={30}
                                        placeholder="5 días"
                                        onChange={(e) => cambiar(i, 'duracion', e.target.value)}
                                    />
                                </label>
                                <button
                                    type="button"
                                    className="boton-quitar"
                                    aria-label={`Quitar ${i.nombre}`}
                                    onClick={() => actualizar(items.filter((x) => x !== i))}
                                >
                                    ✕
                                </button>
                            </li>
                        );
                    })}
                </ul>
            )}
            <datalist id="duraciones-med">
                {DURACIONES.map((d) => (
                    <option key={d} value={d} />
                ))}
            </datalist>
        </div>
    );
};