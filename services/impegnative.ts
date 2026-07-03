import impegnativeData from '../mock/impegnative.json';
import prestazioniData from '../mock/prestazioni.json';
import type { Impegnativa, Prestazione } from '../types';
import { normalizzaCF } from './anagrafica';

const impegnative = impegnativeData as Impegnativa[];
const prestazioni = prestazioniData as Prestazione[];

export const PRIORITA_DESCRIZIONI: Record<string, string> = {
  U: 'urgente, il prima possibile',
  B: 'entro 10 giorni lavorativi',
  D: 'entro 60 giorni',
  P: 'entro 120 giorni, programmabile',
};

export function normalizzaNRE(nre: string): string {
  return nre.replace(/\s/g, '');
}

export function validaNRE(nre: string, codiceFiscale: string): {
  valid: boolean;
  impegnativa?: Impegnativa;
  prestazione?: Prestazione;
  finestraAttesa?: string;
} {
  const normalizedNRE = normalizzaNRE(nre);
  const normalizedCF = normalizzaCF(codiceFiscale);

  const impegnativa = impegnative.find(
    (i) => normalizzaNRE(i.NRE) === normalizedNRE && normalizzaCF(i.codice_fiscale) === normalizedCF,
  );

  if (!impegnativa) {
    return { valid: false };
  }

  const prestazione = prestazioni.find(
    (p) => p.codice_nomenclatore === impegnativa.codice_nomenclatore,
  );

  return {
    valid: true,
    impegnativa,
    prestazione,
    finestraAttesa: PRIORITA_DESCRIZIONI[impegnativa.priorita] ?? impegnativa.priorita,
  };
}

export function getImpegnativePerCF(codiceFiscale: string): Impegnativa[] {
  return impegnative.filter(
    (i) => normalizzaCF(i.codice_fiscale) === normalizzaCF(codiceFiscale),
  );
}

export function getPrestazioneByCodice(codice: string): Prestazione | undefined {
  return prestazioni.find((p) => p.codice_nomenclatore === codice || p.id === codice);
}

export function getAllPrestazioni(): Prestazione[] {
  return prestazioni;
}

export function cercaPrestazione(query: string): Prestazione[] {
  const q = query.toLowerCase().trim();
  if (!q) return prestazioni;

  return prestazioni.filter(
    (p) =>
      p.nome.toLowerCase().includes(q) ||
      (p.abbreviazione?.toLowerCase().includes(q) ?? false) ||
      p.codice_nomenclatore.toLowerCase().includes(q),
  );
}
