export interface Profilo {
  nome: string;
  cognome: string;
  telefono: string;
  codice_fiscale: string;
}

export interface Prestazione {
  id: string;
  nome: string;
  abbreviazione: string | null;
  codice_nomenclatore: string;
  costo_con_ricetta: number;
  costo_senza_ricetta: number;
}

export interface Slot {
  id: string;
  /** Ordine fisso di proposta (1 = prima scelta), indipendente dalla data */
  ordine_proposta: number;
  data: string;
  orario: string;
  sede: string;
  indirizzo: string;
  regime: 'SSN' | 'ALPI';
  priorita_compatibile: string[];
}

export interface Impegnativa {
  NRE: string;
  nome_assistito: string;
  cognome_assistito: string;
  codice_fiscale: string;
  prestazione_nome: string;
  codice_nomenclatore: string;
  priorita: 'U' | 'B' | 'D' | 'P';
  esenzione: string | null;
}

export type Regime = 'SSN' | 'ALPI';
export type MetodoPagamento = 'struttura' | 'punto_fisico' | 'pagopa';
export type NodoId =
  | 'N0'
  | 'N0-rifiutato'
  | 'N1'
  | 'N2'
  | 'N3'
  | 'N4'
  | 'N5'
  | 'N6'
  | 'N7'
  | 'N8'
  | 'N8a'
  | 'N8a-err'
  | 'N8b'
  | 'N9'
  | 'N9a'
  | 'N9b'
  | 'N10'
  | 'N11'
  | 'N11a'
  | 'N11b'
  | 'N11c'
  | 'N12'
  | 'N12b'
  | 'N13';

export type AgentStatus = 'idle' | 'ascolto' | 'parla' | 'elaborazione';

export interface TranscriptEntry {
  id: string;
  role: 'user' | 'agent';
  text: string;
  timestamp: number;
}

export interface ToolResponsePayload {
  success: boolean;
  nodo: NodoId;
  istruzioni: string;
  transizioniAmmesse: string[];
  dati?: Record<string, unknown>;
  messaggioUtente?: string;
}
