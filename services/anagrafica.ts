import profiliData from '../mock/profili.json';
import type { Profilo } from '../types';

const profili = profiliData as Profilo[];

const MONTHS: Record<string, number> = {
  A: 1, B: 2, C: 3, D: 4, E: 5, H: 6,
  L: 7, M: 8, P: 9, R: 10, S: 11, T: 12,
};

const PAROLE_CIFRE: Record<string, string> = {
  zero: '0',
  uno: '1',
  un: '1',
  una: '1',
  due: '2',
  tre: '3',
  quattro: '4',
  cinque: '5',
  sei: '6',
  sette: '7',
  otto: '8',
  nove: '9',
};

/** Lettere dettate a voce (es. "esse", "effe") per codice fiscale — ordine per lunghezza decrescente. */
const PAROLE_LETTERE: Array<[string, string]> = [
  ['doppia vu', 'W'],
  ['i lunga', 'I'],
  ['ipsilon', 'Y'],
  ['zeta', 'Z'],
  ['acca', 'H'],
  ['effe', 'F'],
  ['elle', 'L'],
  ['emme', 'M'],
  ['enne', 'N'],
  ['erre', 'R'],
  ['esse', 'S'],
  ['ics', 'X'],
  ['kappa', 'K'],
  ['torino', 'T'],
  ['como', 'C'],
  ['domodossola', 'D'],
  ['ancona', 'A'],
  ['bologna', 'B'],
  ['firenze', 'F'],
  ['genova', 'G'],
  ['imola', 'I'],
  ['livorno', 'L'],
  ['milano', 'M'],
  ['napoli', 'N'],
  ['otranto', 'O'],
  ['palermo', 'P'],
  ['quarto', 'Q'],
  ['roma', 'R'],
  ['savona', 'S'],
  ['udine', 'U'],
  ['venezia', 'V'],
  ['bi', 'B'],
  ['ci', 'C'],
  ['di', 'D'],
  ['gi', 'G'],
  ['pi', 'P'],
  ['cu', 'Q'],
  ['vu', 'V'],
  ['ti', 'T'],
  ['a', 'A'],
  ['b', 'B'],
  ['c', 'C'],
  ['d', 'D'],
  ['e', 'E'],
  ['f', 'F'],
  ['g', 'G'],
  ['h', 'H'],
  ['i', 'I'],
  ['l', 'L'],
  ['m', 'M'],
  ['n', 'N'],
  ['o', 'O'],
  ['p', 'P'],
  ['q', 'Q'],
  ['r', 'R'],
  ['s', 'S'],
  ['t', 'T'],
  ['u', 'U'],
  ['v', 'V'],
  ['z', 'Z'],
];

function rimuoviPause(testo: string): string {
  return testo
    .replace(/\.{2,}/g, ' ')
    .replace(/[,;]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Converte dettatura vocale italiana (es. "tre tre tre") in cifre prima del lookup. */
export function paroleCifreInNumeri(testo: string): string {
  let out = rimuoviPause(testo.toLowerCase());
  out = out.replace(/\b(doppio|doppia|doppie)\s+/g, '');
  for (const [parola, cifra] of Object.entries(PAROLE_CIFRE)) {
    out = out.replace(new RegExp(`\\b${parola}\\b`, 'g'), cifra);
  }
  return out;
}

/** Converte lettere dettate a voce (es. "esse", "effe") in caratteri per il codice fiscale. */
export function paroleLettereInCaratteri(testo: string): string {
  let out = rimuoviPause(testo.toLowerCase());
  out = paroleCifreInNumeri(out);
  for (const [parola, lettera] of PAROLE_LETTERE) {
    out = out.replace(new RegExp(`\\b${parola}\\b`, 'g'), lettera);
  }
  return out;
}

export function normalizzaTelefono(telefono: string): string {
  let s = paroleCifreInNumeri(telefono);
  s = s.replace(/^\+39/, '').replace(/^0039/, '');
  return s.replace(/\D/g, '');
}

export function isTelefonoValido(telefono: string): boolean {
  const digits = normalizzaTelefono(telefono);
  // I profili demo includono numeri normalizzati a 12 cifre.
  return digits.length >= 9 && digits.length <= 12;
}

export function normalizzaCF(cf: string): string {
  let s = paroleLettereInCaratteri(cf);
  const out = s.replace(/[^A-Z0-9]/gi, '').toUpperCase();
  // #region agent log
  fetch('http://127.0.0.1:7651/ingest/961750a7-4c1b-4bd8-bd65-3e5bc1296539',{method:'POST',headers:{'Content-Type':'application/json','X-Debug-Session-Id':'e56d44'},body:JSON.stringify({sessionId:'e56d44',location:'anagrafica.ts:normalizzaCF',message:'normalizzaCF io',data:{hypothesisId:'F,G,H,I',input:cf,afterParole:s,output:out,outLen:out.length},timestamp:Date.now(),runId:'post-fix'})}).catch(()=>{});
  // #endregion
  return out;
}

export function estraiDataNascitaDaCF(cf: string): string | null {
  const normalized = normalizzaCF(cf);
  if (normalized.length < 11) return null;

  const yearPart = parseInt(normalized.slice(6, 8), 10);
  const monthChar = normalized[8];
  const dayPart = parseInt(normalized.slice(9, 11), 10);
  const month = MONTHS[monthChar];

  if (!month || Number.isNaN(yearPart) || Number.isNaN(dayPart)) return null;

  const fullYear = yearPart <= 30 ? 2000 + yearPart : 1900 + yearPart;
  const day = dayPart > 40 ? dayPart - 40 : dayPart;

  return `${String(day).padStart(2, '0')}/${String(month).padStart(2, '0')}/${fullYear}`;
}

export function normalizzaDataNascita(data: string): string {
  const cleaned = data.replace(/\s/g, '').replace(/-/g, '/');
  const parts = cleaned.split('/');
  if (parts.length !== 3) return cleaned;

  const [d, m, y] = parts;
  const year = y.length === 2 ? (parseInt(y, 10) <= 30 ? `20${y}` : `19${y}`) : y;
  return `${d.padStart(2, '0')}/${m.padStart(2, '0')}/${year}`;
}

export function cercaProfiloPerTelefono(telefono: string): Profilo | null {
  const normalized = normalizzaTelefono(telefono);
  return profili.find((p) => normalizzaTelefono(p.telefono) === normalized) ?? null;
}

export function cercaProfiloPerCF(cf: string): Profilo | null {
  const normalized = normalizzaCF(cf);
  return profili.find((p) => normalizzaCF(p.codice_fiscale) === normalized) ?? null;
}

/** Autentica solo tramite lookup del CF in profili.json. */
export function autenticaPerCF(cf: string): { success: boolean; profilo?: Profilo; failReason?: string } {
  const normalized = normalizzaCF(cf);
  const profilo = cercaProfiloPerCF(cf);
  if (!profilo) {
    // #region agent log
    fetch('http://127.0.0.1:7651/ingest/961750a7-4c1b-4bd8-bd65-3e5bc1296539',{method:'POST',headers:{'Content-Type':'application/json','X-Debug-Session-Id':'e56d44'},body:JSON.stringify({sessionId:'e56d44',location:'anagrafica.ts:autenticaPerCF',message:'cf not in profili',data:{hypothesisId:'C',failReason:'CF_NOT_FOUND',cfLen:normalized.length,cfSuffix:normalized.slice(-4)},timestamp:Date.now()})}).catch(()=>{});
    // #endregion
    return { success: false, failReason: 'CF_NOT_FOUND' };
  }
  // #region agent log
  fetch('http://127.0.0.1:7651/ingest/961750a7-4c1b-4bd8-bd65-3e5bc1296539',{method:'POST',headers:{'Content-Type':'application/json','X-Debug-Session-Id':'e56d44'},body:JSON.stringify({sessionId:'e56d44',location:'anagrafica.ts:autenticaPerCF',message:'cf found in profili',data:{hypothesisId:'C',cfLen:normalized.length,cfSuffix:normalized.slice(-4),profiloId:profilo.nome},timestamp:Date.now()})}).catch(()=>{});
  // #endregion
  return { success: true, profilo };
}

export function autenticaUltime4CF(profilo: Profilo, ultime4: string): boolean {
  const cf = normalizzaCF(profilo.codice_fiscale);
  const input = normalizzaCF(ultime4);
  return cf.slice(-4) === input.slice(-4);
}

export function autenticaCompleta(
  nome: string,
  cognome: string,
  dataNascita: string,
  cf: string,
): { success: boolean; profilo?: Profilo; failReason?: string } {
  return autenticaPerCF(cf);
}

export function getAllProfili(): Profilo[] {
  return profili;
}
