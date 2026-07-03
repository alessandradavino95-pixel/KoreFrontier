import { getNodoContext, getNodoIstruzioni } from './nodes';
import {
  adattaPronomi,
  messaggioBloccoTelefono,
  messaggioEmergenza,
  messaggioFuoriPerimetro,
  messaggioPrimoFallimentoAuth,
  messaggioPrimoFallimentoTelefono,
  messaggioPrimoRifiutoTelefono,
  messaggioNumeroPrenotazione,
  messaggioChiusuraPrenotazione,
  messaggioNumeroPrenotazioneErrato,
  messaggioRipetiNumeroPrenotazione,
  messaggioRichiestaConfermaNumero,
  numeriPrenotazioneCorrispondono,
  messaggioSecondoFallimentoAuth,
  messaggioSecondoFallimentoTelefono,
  rilevaEmergenza,
  rilevaFuoriPerimetro,
  shouldEscalateLoop,
} from './rules';
import {
  autenticaCompleta,
  autenticaPerCF,
  autenticaUltime4CF,
  cercaProfiloPerTelefono,
  isTelefonoValido,
  normalizzaCF,
  normalizzaTelefono,
} from '../services/anagrafica';
import {
  cercaSlotALPI,
  cercaSlotSSN,
  getCostoPrestazione,
  getSlotById,
  slotToSummary,
} from '../services/cup';
import { cercaPrestazione as cercaPrestazioneService, validaNRE as validaNREService } from '../services/impegnative';
import {
  generaNumeroPrenotazione,
  generaRichiamataOperatore,
  processaPagamento,
} from '../services/pagamento';
import type {
  Impegnativa,
  MetodoPagamento,
  NodoId,
  Prestazione,
  Profilo,
  Regime,
  Slot,
  ToolResponsePayload,
} from '../types';

export interface SessionState {
  nodoCorrente: NodoId;
  telefono?: string;
  profilo?: Profilo;
  numeroRiconosciuto: boolean;
  telefonoVerificato: boolean;
  accessoBloccato: boolean;
  tentativiRifiutoTelefono: number;
  tentativiDictaturaTelefono: number;
  tentativiAuth: number;
  tentativiNRE: number;
  turniSenzaAvanzamento: number;
  ultimoNodo: NodoId;
  autenticato: boolean;
  impegnativa?: Impegnativa;
  regime: Regime;
  prestazione?: Prestazione;
  slotProposto?: Slot;
  slotConfermato?: Slot;
  slotEsclusi: string[];
  sediEscluse: string[];
  prenotazioneId?: string;
  metodoPagamento?: MetodoPagamento;
  pagamentoDettaglio?: string;
  isCaregiver: boolean;
  richiamataId?: string;
  inListaAttesa: boolean;
}

export function createInitialState(): SessionState {
  return {
    nodoCorrente: 'N0',
    numeroRiconosciuto: false,
    telefonoVerificato: false,
    accessoBloccato: false,
    tentativiRifiutoTelefono: 0,
    tentativiDictaturaTelefono: 0,
    tentativiAuth: 0,
    tentativiNRE: 0,
    turniSenzaAvanzamento: 0,
    ultimoNodo: 'N0',
    autenticato: false,
    regime: 'SSN',
    isCaregiver: false,
    inListaAttesa: false,
    slotEsclusi: [],
    sediEscluse: [],
  };
}

export class DialogEngine {
  state: SessionState;

  constructor() {
    this.state = createInitialState();
  }

  reset(): void {
    this.state = createInitialState();
  }

  private transition(nodo: NodoId, advanced = true): void {
    if (nodo === this.state.nodoCorrente && !advanced) {
      this.state.turniSenzaAvanzamento += 1;
    } else if (nodo !== this.state.nodoCorrente) {
      this.state.ultimoNodo = this.state.nodoCorrente;
      this.state.nodoCorrente = nodo;
      this.state.turniSenzaAvanzamento = 0;
    } else {
      this.state.turniSenzaAvanzamento = 0;
    }
  }

  private buildResponse(
    success: boolean,
    nodo: NodoId,
    dati?: Record<string, unknown>,
    messaggioUtente?: string,
  ): ToolResponsePayload {
    const ctx = getNodoContext(nodo);
    return {
      success,
      nodo,
      istruzioni: getNodoIstruzioni(nodo) + ' ' + adattaPronomi(this.state.isCaregiver),
      transizioniAmmesse: ctx.transizioniAmmesse,
      dati,
      messaggioUtente,
    };
  }

  checkEmergenza(testo: string): ToolResponsePayload | null {
    if (rilevaEmergenza(testo)) {
      return {
        success: true,
        nodo: this.state.nodoCorrente,
        istruzioni: messaggioEmergenza(),
        transizioniAmmesse: ['fine'],
        messaggioUtente: messaggioEmergenza(),
      };
    }
    return null;
  }

  checkFuoriPerimetro(testo: string): ToolResponsePayload | null {
    if (rilevaFuoriPerimetro(testo)) {
      this.transition('N13');
      return this.escalationOperatore('Richiesta fuori perimetro');
    }
    return null;
  }

  checkLoop(): ToolResponsePayload | null {
    if (shouldEscalateLoop(this.state.turniSenzaAvanzamento)) {
      return this.escalationOperatore('Conversazione bloccata senza avanzamento');
    }
    return null;
  }

  private guardTelefonoObbligatorio(): ToolResponsePayload | null {
    if (this.state.accessoBloccato || this.state.nodoCorrente === 'N0-rifiutato') {
      return this.buildResponse(false, 'N0-rifiutato', {
        errore: 'Accesso bloccato: numero di telefono obbligatorio.',
        bloccato: true,
      }, messaggioBloccoTelefono());
    }
    if (!this.state.telefonoVerificato) {
      this.transition('N0', false);
      return this.buildResponse(false, 'N0', {
        errore: 'Identificazione telefonica obbligatoria prima di procedere.',
      }, 'Prima di procedere devo avere il suo numero di telefono. Può dettarmelo?');
    }
    return null;
  }

  rifiutaNumeroTelefono(): ToolResponsePayload {
    this.state.tentativiRifiutoTelefono += 1;

    if (this.state.tentativiRifiutoTelefono < 2) {
      this.transition('N0', false);
      return this.buildResponse(
        false,
        'N0',
        { tentativiRimasti: 2 - this.state.tentativiRifiutoTelefono },
        messaggioPrimoRifiutoTelefono(),
      );
    }

    this.state.accessoBloccato = true;
    this.transition('N0-rifiutato');
    return this.buildResponse(
      false,
      'N0-rifiutato',
      { bloccato: true, tentativiEsauriti: true },
      messaggioBloccoTelefono(),
    );
  }

  private gestisciFallimentoDictaturaTelefono(): ToolResponsePayload {
    this.state.tentativiDictaturaTelefono += 1;

    if (this.state.tentativiDictaturaTelefono >= 2) {
      const resp = this.escalationOperatore('Numero di telefono non riconosciuto dopo 2 tentativi');
      resp.messaggioUtente = messaggioSecondoFallimentoTelefono();
      return resp;
    }

    this.transition('N0', false);
    return this.buildResponse(
      false,
      'N0',
      { tentativiRimasti: 2 - this.state.tentativiDictaturaTelefono },
      messaggioPrimoFallimentoTelefono(),
    );
  }

  numeroTelefonoErrato(): ToolResponsePayload {
    return this.gestisciFallimentoDictaturaTelefono();
  }

  verificaTelefono(telefono: string): ToolResponsePayload {
    const normalized = normalizzaTelefono(telefono);

    if (!isTelefonoValido(normalized)) {
      return this.gestisciFallimentoDictaturaTelefono();
    }

    this.state.telefono = normalized;
    this.state.telefonoVerificato = true;
    this.state.accessoBloccato = false;
    this.state.tentativiRifiutoTelefono = 0;
    this.state.tentativiDictaturaTelefono = 0;
    const profilo = cercaProfiloPerTelefono(normalized);

    if (profilo) {
      this.state.profilo = profilo;
      this.state.numeroRiconosciuto = true;
      this.transition('N1');
      return this.buildResponse(true, 'N1', {
        profilo: { nome: profilo.nome, cognome: profilo.cognome },
      });
    }

    this.state.numeroRiconosciuto = false;
    this.transition('N2');
    return this.buildResponse(true, 'N2', { telefono: normalized });
  }

  rilevaIntento(intent: 'info' | 'prenotazione' | 'operatore'): ToolResponsePayload {
    const guard = this.guardTelefonoObbligatorio();
    if (guard) return guard;

    switch (intent) {
      case 'info':
        this.transition('N4');
        return this.buildResponse(true, 'N4');
      case 'prenotazione':
        this.transition('N5');
        return this.buildResponse(
          true,
          'N5',
          undefined,
          'Chiedi subito se la prenotazione è per l\'utente stesso o per un familiare. Non chiedere ancora autenticazione né prestazioni.',
        );
      case 'operatore':
        return this.escalationOperatore('Richiesta operatore');
    }
  }

  confermaSoggettoPrenotazione(perFamiliare: boolean): ToolResponsePayload {
    const guard = this.guardTelefonoObbligatorio();
    if (guard) return guard;

    if (perFamiliare) {
      this.state.isCaregiver = true;
    }
    this.transition('N6');
    return this.buildResponse(true, 'N6', {
      authTipo: this.state.numeroRiconosciuto ? 'ultime4cf' : 'completa',
    });
  }

  private isNodoPostAuth(nodo: NodoId): boolean {
    const postAuth: NodoId[] = [
      'N7', 'N8', 'N8a', 'N8a-err', 'N8b', 'N9', 'N9a', 'N9b',
      'N10', 'N11', 'N11a', 'N11b', 'N11c', 'N12', 'N12b',
    ];
    return postAuth.includes(nodo);
  }

  private guardAutenticazione(): ToolResponsePayload | null {
    if (!this.state.autenticato && this.isNodoPostAuth(this.state.nodoCorrente)) {
      this.transition('N6', false);
      return this.buildResponse(false, 'N6', {
        errore: 'Autenticazione obbligatoria prima di procedere con la prenotazione.',
      });
    }
    return null;
  }

  avanzaDaSaluto(): ToolResponsePayload {
    const guard = this.guardTelefonoObbligatorio();
    if (guard) return guard;

    this.transition('N3');
    return this.buildResponse(true, 'N3');
  }

  autenticaUtente(params: {
    tipo: 'ultime4' | 'completa';
    ultime4?: string;
    nome?: string;
    cognome?: string;
    dataNascita?: string;
    codiceFiscale?: string;
  }): ToolResponsePayload {
    const guard = this.guardTelefonoObbligatorio();
    if (guard) return guard;

    let success = false;
    let branch: 'cf_profili' | 'ultime4' | 'completa' | 'none' = 'none';
    let failReason: string | undefined;

    const cfRaw = params.codiceFiscale?.trim() || params.ultime4?.trim();
    const cfLen = cfRaw ? normalizzaCF(cfRaw).length : 0;

    if (cfRaw && cfLen >= 11) {
      branch = 'cf_profili';
      const result = autenticaPerCF(cfRaw);
      success = result.success;
      failReason = result.failReason;
      if (result.profilo) {
        this.state.profilo = result.profilo;
      }
      // #region agent log
      fetch('http://127.0.0.1:7651/ingest/961750a7-4c1b-4bd8-bd65-3e5bc1296539',{method:'POST',headers:{'Content-Type':'application/json','X-Debug-Session-Id':'e56d44'},body:JSON.stringify({sessionId:'e56d44',location:'dialogEngine.ts:autenticaUtente',message:'auth branch cf_profili',data:{hypothesisId:'A,C,E',branch,success,failReason,cfLen,fromCodiceFiscale:Boolean(params.codiceFiscale?.trim()),fromUltime4:Boolean(params.ultime4?.trim()),tipo:params.tipo},timestamp:Date.now(),runId:'post-fix'})}).catch(()=>{});
      // #endregion
    }

    if (!success && params.tipo === 'ultime4' && this.state.profilo && params.ultime4) {
      branch = 'ultime4';
      success = autenticaUltime4CF(this.state.profilo, params.ultime4);
      // #region agent log
      fetch('http://127.0.0.1:7651/ingest/961750a7-4c1b-4bd8-bd65-3e5bc1296539',{method:'POST',headers:{'Content-Type':'application/json','X-Debug-Session-Id':'e56d44'},body:JSON.stringify({sessionId:'e56d44',location:'dialogEngine.ts:autenticaUtente',message:'auth branch ultime4',data:{hypothesisId:'A,E',branch,success,hasProfilo:Boolean(this.state.profilo),hasUltime4:Boolean(params.ultime4),hasCodiceFiscale:Boolean(params.codiceFiscale),ultime4Len:params.ultime4?.length??0,cfFieldLen:params.codiceFiscale?.length??0},timestamp:Date.now(),runId:'post-fix'})}).catch(()=>{});
      // #endregion
    } else if (!success && params.tipo === 'completa' && params.nome && params.cognome && params.dataNascita && params.codiceFiscale) {
      branch = 'completa';
      const result = autenticaCompleta(params.nome, params.cognome, params.dataNascita, params.codiceFiscale);
      success = result.success;
      failReason = result.failReason;
      if (result.profilo) {
        this.state.profilo = result.profilo;
      }
      // #region agent log
      fetch('http://127.0.0.1:7651/ingest/961750a7-4c1b-4bd8-bd65-3e5bc1296539',{method:'POST',headers:{'Content-Type':'application/json','X-Debug-Session-Id':'e56d44'},body:JSON.stringify({sessionId:'e56d44',location:'dialogEngine.ts:autenticaUtente',message:'auth branch completa',data:{hypothesisId:'B,D',branch,success,failReason},timestamp:Date.now(),runId:'post-fix'})}).catch(()=>{});
      // #endregion
    } else if (!success && branch === 'none') {
      // #region agent log
      fetch('http://127.0.0.1:7651/ingest/961750a7-4c1b-4bd8-bd65-3e5bc1296539',{method:'POST',headers:{'Content-Type':'application/json','X-Debug-Session-Id':'e56d44'},body:JSON.stringify({sessionId:'e56d44',location:'dialogEngine.ts:autenticaUtente',message:'auth branch none',data:{hypothesisId:'A,B,E',tipo:params.tipo,hasProfilo:Boolean(this.state.profilo),hasUltime4:Boolean(params.ultime4),hasCodiceFiscale:Boolean(params.codiceFiscale),hasNome:Boolean(params.nome),hasCognome:Boolean(params.cognome),hasDataNascita:Boolean(params.dataNascita),cfLen},timestamp:Date.now(),runId:'post-fix'})}).catch(()=>{});
      // #endregion
    }

    if (success) {
      this.state.autenticato = true;
      this.state.tentativiAuth = 0;
      this.transition('N7');
      return this.buildResponse(true, 'N7', {
        profilo: this.state.profilo,
      });
    }

    this.state.tentativiAuth += 1;
    if (this.state.tentativiAuth >= 2) {
      const resp = this.escalationOperatore('Autenticazione fallita dopo 2 tentativi');
      resp.messaggioUtente = messaggioSecondoFallimentoAuth();
      return resp;
    }

    this.transition('N6', false);
    return this.buildResponse(
      false,
      'N6',
      { tentativiRimasti: 2 - this.state.tentativiAuth },
      messaggioPrimoFallimentoAuth(),
    );
  }

  cercaPrestazione(query: string): ToolResponsePayload {
    const authGuard = this.guardAutenticazione();
    if (authGuard) return authGuard;

    const results = cercaPrestazioneService(query);
    if (results.length === 1) {
      this.state.prestazione = results[0];
      this.transition('N8');
      return this.buildResponse(true, 'N8', { prestazione: results[0] });
    }
    return this.buildResponse(true, 'N7', { prestazioni: results });
  }

  selezionaPrestazione(prestazioneId: string): ToolResponsePayload {
    const authGuard = this.guardAutenticazione();
    if (authGuard) return authGuard;

    const results = cercaPrestazioneService(prestazioneId);
    const match = results.find((p) => p.id === prestazioneId) ?? results[0];
    if (!match) {
      this.transition('N7', false);
      return this.buildResponse(false, 'N7');
    }
    this.state.prestazione = match;
    this.transition('N8');
    return this.buildResponse(true, 'N8', { prestazione: match });
  }

  validaNRE(nre: string): ToolResponsePayload {
    const authGuard = this.guardAutenticazione();
    if (authGuard) return authGuard;

    if (!this.state.profilo) {
      return this.buildResponse(false, 'N6', { errore: 'Utente non autenticato' });
    }

    const result = validaNREService(nre, this.state.profilo.codice_fiscale);

    if (result.valid && result.impegnativa && result.prestazione) {
      this.state.impegnativa = result.impegnativa;
      this.state.prestazione = result.prestazione;
      this.state.regime = 'SSN';
      this.state.tentativiNRE = 0;
      this.transition('N9');
      return this.buildResponse(true, 'N9', {
        impegnativa: result.impegnativa,
        prestazione: result.prestazione,
        finestraAttesa: result.finestraAttesa,
      });
    }

    this.state.tentativiNRE += 1;
    this.transition('N8a-err');

    if (this.state.tentativiNRE >= 2) {
      return this.buildResponse(false, 'N8a-err', {
        messaggio: 'Dopo due tentativi falliti, rivolgersi al medico di base per una nuova impegnativa.',
        fine: true,
      });
    }

    return this.buildResponse(false, 'N8a-err', {
      tentativiRimasti: 2 - this.state.tentativiNRE,
    });
  }

  impostaRegimeAlpi(conferma: boolean): ToolResponsePayload {
    const authGuard = this.guardAutenticazione();
    if (authGuard) return authGuard;

    if (!conferma) {
      this.transition('N3');
      return this.buildResponse(false, 'N3', { regimeRifiutato: true });
    }

    this.state.regime = 'ALPI';
    this.state.impegnativa = undefined;
    this.transition('N9');
    const costo = this.state.prestazione
      ? getCostoPrestazione(this.state.prestazione.id, 'ALPI')
      : null;
    return this.buildResponse(true, 'N9', { regime: 'ALPI', costo });
  }

  cercaSlot(
    accettaAlpi?: boolean,
    accettaListaAttesa?: boolean,
    escludiSlotId?: string,
    escludiSede?: string,
  ): ToolResponsePayload {
    const authGuard = this.guardAutenticazione();
    if (authGuard) return authGuard;

    if (!this.state.prestazione) {
      return this.buildResponse(false, 'N7');
    }

    if (escludiSlotId && !this.state.slotEsclusi.includes(escludiSlotId)) {
      this.state.slotEsclusi.push(escludiSlotId);
    }
    if (escludiSede && !this.state.sediEscluse.includes(escludiSede)) {
      this.state.sediEscluse.push(escludiSede);
    }

    const searchOptions = {
      excludeSlotIds: this.state.slotEsclusi,
      excludeSedi: this.state.sediEscluse,
    };

    let result;

    if (this.state.regime === 'SSN' && this.state.impegnativa) {
      result = cercaSlotSSN(this.state.impegnativa.priorita, searchOptions);
      if (!result.slot && result.alternativaAlpi && accettaAlpi) {
        this.state.regime = 'ALPI';
        this.state.slotProposto = result.alternativaAlpi;
        this.transition('N9a');
        const alternativiAlpi = result.alternativi?.map(slotToSummary) ?? [];
        return this.buildResponse(true, 'N9a', {
          slot: result.alternativaAlpi,
          regime: 'ALPI',
          priorita: this.state.impegnativa?.priorita,
          alternativi: alternativiAlpi,
          alternativiDisponibili: alternativiAlpi.length,
          messaggio: 'Proposta alternativa ALPI a pagamento.',
        });
      }
      if (!result.slot && result.listaAttesa && accettaListaAttesa) {
        this.state.inListaAttesa = true;
        this.transition('N9b');
        return this.buildResponse(true, 'N9b', { listaAttesa: true });
      }
      if (!result.slot) {
        this.transition('N9b');
        return this.buildResponse(false, 'N9b', {
          alternativaAlpi: result.alternativaAlpi,
          listaAttesa: result.listaAttesa,
        });
      }
    } else {
      result = cercaSlotALPI(this.state.impegnativa?.priorita, searchOptions);
      if (!result.slot) {
        this.transition('N9b');
        return this.buildResponse(false, 'N9b', { listaAttesa: true });
      }
    }

    this.state.slotProposto = result.slot;
    this.transition('N9a');
    const alternativi = result.alternativi?.map(slotToSummary) ?? [];
    return this.buildResponse(true, 'N9a', {
      slot: result.slot,
      regime: this.state.regime,
      priorita: this.state.impegnativa?.priorita,
      alternativi,
      alternativiDisponibili: alternativi.length,
    });
  }

  confermaSlot(slotId?: string): ToolResponsePayload {
    const authGuard = this.guardAutenticazione();
    if (authGuard) return authGuard;

    const slot = slotId ? getSlotById(slotId) : this.state.slotProposto;
    if (!slot) {
      this.transition('N9', false);
      return this.buildResponse(false, 'N9');
    }
    this.state.slotConfermato = slot;
    this.transition('N10');
    return this.buildResponse(true, 'N10', { slot });
  }

  creaPrenotazione(): ToolResponsePayload {
    const authGuard = this.guardAutenticazione();
    if (authGuard) return authGuard;

    this.state.prenotazioneId = generaNumeroPrenotazione();
    this.transition('N11');
    const resp = this.buildResponse(true, 'N11', {
      prenotazioneId: this.state.prenotazioneId,
    });
    resp.istruzioni =
      'NON annunciare generazione, creazione o elaborazione della prenotazione. Presenta subito le tre opzioni di pagamento. ' +
      resp.istruzioni;
    return resp;
  }

  selezionaPagamento(metodo: MetodoPagamento): ToolResponsePayload {
    const authGuard = this.guardAutenticazione();
    if (authGuard) return authGuard;

    const importo = this.state.prestazione
      ? getCostoPrestazione(this.state.prestazione.id, this.state.regime)
      : undefined;
    const pagamento = processaPagamento(metodo, importo ?? undefined);
    this.state.metodoPagamento = metodo;
    this.state.pagamentoDettaglio = pagamento.dettaglio;

    const nodoMap: Record<MetodoPagamento, NodoId> = {
      struttura: 'N11a',
      punto_fisico: 'N11b',
      pagopa: 'N11c',
    };
    const nodo = nodoMap[metodo];
    this.transition(nodo);
    this.transition('N12');

    const partiMessaggio: string[] = [];
    if (metodo === 'punto_fisico') {
      partiMessaggio.push(
        'Perfetto, ha scelto il pagamento presso farmacia o tabacchi. Riceverà un promemoria 48 ore prima dell\'appuntamento.',
      );
    }
    if (this.state.prenotazioneId) {
      partiMessaggio.push(messaggioNumeroPrenotazione(this.state.prenotazioneId));
      partiMessaggio.push(messaggioRichiestaConfermaNumero());
    }
    const messaggioUtente = partiMessaggio.length > 0 ? partiMessaggio.join(' ') : undefined;

    return this.buildResponse(
      true,
      'N12',
      {
        pagamento,
        slot: this.state.slotConfermato,
        prenotazioneId: this.state.prenotazioneId,
        profilo: this.state.profilo,
        ...(metodo === 'punto_fisico' ? { reminder48h: true } : {}),
      },
      messaggioUtente,
    );
  }

  confermaNumeroPrenotazione(
    tipo: 'annotato' | 'ripetuto' | 'non_annotato',
    numeroRipetuto?: string,
  ): ToolResponsePayload {
    const authGuard = this.guardAutenticazione();
    if (authGuard) return authGuard;

    const prenotazioneId = this.state.prenotazioneId;
    if (!prenotazioneId) {
      return this.buildResponse(false, 'N12', { errore: 'Numero prenotazione non disponibile.' });
    }

    if (this.state.nodoCorrente === 'N12') {
      this.transition('N12b');
    }

    if (tipo === 'annotato') {
      const resp = this.buildResponse(
        true,
        'N12b',
        { prenotazioneId, verificato: true },
        messaggioChiusuraPrenotazione(),
      );
      resp.transizioniAmmesse = ['fine'];
      return resp;
    }

    if (tipo === 'non_annotato') {
      return this.buildResponse(
        true,
        'N12b',
        { prenotazioneId, ripetizione: true },
        messaggioRipetiNumeroPrenotazione(prenotazioneId),
      );
    }

    if (!numeroRipetuto?.trim()) {
      return this.buildResponse(
        false,
        'N12b',
        { prenotazioneId },
        messaggioRipetiNumeroPrenotazione(prenotazioneId),
      );
    }

    if (numeriPrenotazioneCorrispondono(numeroRipetuto, prenotazioneId)) {
      const resp = this.buildResponse(
        true,
        'N12b',
        { prenotazioneId, verificato: true },
        messaggioChiusuraPrenotazione(),
      );
      resp.transizioniAmmesse = ['fine'];
      return resp;
    }

    return this.buildResponse(
      false,
      'N12b',
      { prenotazioneId, corrispondenza: false },
      messaggioNumeroPrenotazioneErrato(prenotazioneId),
    );
  }

  escalationOperatore(motivo: string): ToolResponsePayload {
    this.state.richiamataId = generaRichiamataOperatore();
    this.transition('N13');
    return this.buildResponse(true, 'N13', {
      motivo,
      richiamataId: this.state.richiamataId,
    });
  }

  getRiepilogo(): Record<string, unknown> {
    return {
      nodo: this.state.nodoCorrente,
      profilo: this.state.profilo,
      prestazione: this.state.prestazione,
      slot: this.state.slotConfermato,
      prenotazioneId: this.state.prenotazioneId,
      pagamento: this.state.pagamentoDettaglio,
      regime: this.state.regime,
    };
  }
}
