import slotData from '../mock/slot.json';
import prestazioniData from '../mock/prestazioni.json';
import type { Prestazione, Regime, Slot } from '../types';

const slots = slotData as Slot[];
const prestazioni = prestazioniData as Prestazione[];

/** Data di riferimento PoC per calcolo finestre di priorità */
export const DATA_RIFERIMENTO = new Date(2025, 6, 1);

const MONTH_ORDER: Record<string, number> = {
  gennaio: 1,
  febbraio: 2,
  marzo: 3,
  aprile: 4,
  maggio: 5,
  giugno: 6,
  luglio: 7,
  agosto: 8,
  settembre: 9,
  ottobre: 10,
  novembre: 11,
  dicembre: 12,
};

/** Giorni massimi dalla data di riferimento per ogni classe di priorità */
const PRIORITY_MAX_DAYS: Record<string, number> = {
  U: 7,
  B: 14,
  D: 60,
  P: 120,
};

/** Fallback per U quando non ci sono slot entro 7 giorni (PoC: primo slot in finestra 14g) */
const PRIORITY_U_FALLBACK_DAYS = 14;

/** Giorni minimi per la proposta primaria (D/P riservano slot prossimi a U/B) */
const PRIORITY_MIN_DAYS: Record<string, number> = {
  D: 21,
  P: 60,
};

/** Target giorni per selezione realistica CUP (D/P non propongono il primo cronologico) */
const PRIORITY_TARGET_DAYS: Record<string, number> = {
  D: 38,
  P: 90,
};

export interface SlotSearchOptions {
  excludeSlotIds?: string[];
  excludeSedi?: string[];
}

export interface SlotSearchResult {
  slot?: Slot;
  alternativi?: Slot[];
  alternativaAlpi?: Slot;
  listaAttesa?: boolean;
  messaggio?: string;
}

function parseItalianDate(data: string): Date {
  const parts = data.toLowerCase().split(' ');
  const day = parseInt(parts[1], 10);
  const month = MONTH_ORDER[parts[2]] ?? 1;
  const year = parseInt(parts[3], 10);
  return new Date(year, month - 1, day);
}

export function giorniDaOggi(data: string): number {
  const slotDate = parseItalianDate(data);
  const diffMs = slotDate.getTime() - DATA_RIFERIMENTO.getTime();
  return Math.round(diffMs / (1000 * 60 * 60 * 24));
}

function isWithinPriorityWindow(priorita: string, giorni: number): boolean {
  if (giorni < 0) return false;
  const maxDays = PRIORITY_MAX_DAYS[priorita] ?? PRIORITY_MAX_DAYS.P;
  if (giorni <= maxDays) return true;
  if (priorita === 'U' && giorni <= PRIORITY_U_FALLBACK_DAYS) return true;
  return false;
}

function matchesRegime(slot: Slot, regime: Regime): boolean {
  if (slot.regime === regime) return true;
  // PoC: gli stessi 9 slot fisici valgono anche per ALPI (catalogo solo SSN)
  if (regime === 'ALPI' && slot.regime === 'SSN') return true;
  return false;
}

function giorniSlot(slot: Slot): number {
  return giorniDaOggi(slot.data);
}

function sortByChronology(slotList: Slot[]): Slot[] {
  return [...slotList].sort((a, b) => giorniSlot(a) - giorniSlot(b));
}

function sortByPriorityStrategy(slotList: Slot[], priorita: string): Slot[] {
  if (priorita === 'U' || priorita === 'B') {
    return sortByChronology(slotList);
  }

  const minDays = PRIORITY_MIN_DAYS[priorita] ?? 0;
  const target = PRIORITY_TARGET_DAYS[priorita] ?? PRIORITY_TARGET_DAYS.P;
  const eligible = slotList.filter((s) => giorniSlot(s) >= minDays);
  const pool = eligible.length > 0 ? eligible : slotList;

  return [...pool].sort((a, b) => {
    const distA = Math.abs(giorniSlot(a) - target);
    const distB = Math.abs(giorniSlot(b) - target);
    if (distA !== distB) return distA - distB;
    return giorniSlot(a) - giorniSlot(b);
  });
}

function matchesExclusions(slot: Slot, options?: SlotSearchOptions): boolean {
  if (options?.excludeSlotIds?.includes(slot.id)) return false;
  if (options?.excludeSedi?.some((sede) => slot.sede.includes(sede) || sede.includes(slot.sede))) {
    return false;
  }
  return true;
}

export function listaSlotCompatibili(
  regime: Regime,
  priorita?: string,
  options?: SlotSearchOptions,
): Slot[] {
  let filtered = slots.filter(
    (s) => matchesRegime(s, regime) && matchesExclusions(s, options),
  );

  if (priorita) {
    filtered = filtered.filter((s) => isWithinPriorityWindow(priorita, giorniSlot(s)));
    return sortByPriorityStrategy(filtered, priorita);
  }

  return sortByChronology(filtered);
}

function pickBestAndAlternatives(compatibili: Slot[]): SlotSearchResult {
  if (compatibili.length === 0) {
    return {};
  }
  return {
    slot: compatibili[0],
    alternativi: compatibili.slice(1),
  };
}

export function cercaSlotSSN(
  priorita: string,
  options?: SlotSearchOptions,
): SlotSearchResult {
  const compatibili = listaSlotCompatibili('SSN', priorita, options);
  const match = pickBestAndAlternatives(compatibili);

  if (match.slot) {
    return match;
  }

  const alternativiAlpi = listaSlotCompatibili('ALPI', priorita, options);
  const alternativaAlpi = alternativiAlpi[0];

  if (alternativaAlpi) {
    return {
      alternativaAlpi,
      alternativi: alternativiAlpi.slice(1),
      messaggio: 'Nessuno slot SSN disponibile per la priorità richiesta.',
    };
  }

  return {
    listaAttesa: true,
    messaggio: 'Nessuno slot disponibile. Possibile inserimento in lista d\'attesa.',
  };
}

export function cercaSlotALPI(
  priorita?: string,
  options?: SlotSearchOptions,
): SlotSearchResult {
  const compatibili = listaSlotCompatibili('ALPI', priorita, options);
  const match = pickBestAndAlternatives(compatibili);

  if (match.slot) {
    return match;
  }

  return {
    listaAttesa: true,
    messaggio: 'Nessuno slot ALPI disponibile al momento.',
  };
}

export function getSlotById(slotId: string): Slot | undefined {
  return slots.find((s) => s.id === slotId);
}

export function getCostoPrestazione(
  prestazioneId: string,
  regime: Regime,
): number | null {
  const prestazione = prestazioni.find((p) => p.id === prestazioneId);
  if (!prestazione) return null;
  return regime === 'SSN' ? prestazione.costo_con_ricetta : prestazione.costo_senza_ricetta;
}

export function getAllSlots(): Slot[] {
  return sortByChronology([...slots]);
}

export function slotToSummary(slot: Slot): Pick<Slot, 'id' | 'data' | 'orario' | 'sede'> {
  return { id: slot.id, data: slot.data, orario: slot.orario, sede: slot.sede };
}
