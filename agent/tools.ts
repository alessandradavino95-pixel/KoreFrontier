import type { DialogEngine } from './dialogEngine';
import type { ToolResponsePayload } from '../types';
import { buildContextMessage } from './systemPrompt';

export const TOOL_DECLARATIONS = [
  {
    name: 'verifica_telefono',
    description:
      'Verifica il numero di telefono dettato dall\'utente dopo conferma. Passa la trascrizione vocale completa così com\'è (anche con pause, cifre in italiano come "tre tre", spazi o trattini): la normalizzazione è automatica. Usare SOLO quando l\'utente ha dettato e confermato un numero, non se rifiuta di fornirlo. Se la dettatura non è riconoscibile, al primo fallimento chiedi di ridettare senza proporre l\'operatore; solo al secondo fallimento il sistema propone l\'operatore. Dopo successo, vai direttamente al saluto (N1 o N2): non annunciare l\'esito della verifica. Un numero valido ma non in anagrafica non è un fallimento: va a N2 con saluto generico.',
    parameters: {
      type: 'OBJECT',
      properties: {
        telefono: {
          type: 'STRING',
          description:
            'Trascrizione completa del numero dettato dall\'utente, inclusa dettatura a coppie ("tre tre"), pause e cifre in parole italiane',
        },
      },
      required: ['telefono'],
    },
  },
  {
    name: 'numero_telefono_errato',
    description:
      'L\'utente ha dettato un numero ma dice che la ripetizione non è corretta, oppure la dettatura non è comprensibile prima della verifica. Al primo fallimento chiedi di ridettare senza proporre l\'operatore; solo al secondo fallimento il sistema propone l\'operatore.',
    parameters: { type: 'OBJECT', properties: {} },
  },
  {
    name: 'rifiuta_numero_telefono',
    description:
      'L\'utente rifiuta di fornire il numero di telefono all\'inizio della chiamata (no, non voglio, preferisco non dirlo, privacy, salta, ecc.).',
    parameters: {
      type: 'OBJECT',
      properties: {
        motivo: {
          type: 'STRING',
          description: 'Breve descrizione del rifiuto dell\'utente (opzionale)',
        },
      },
    },
  },
  {
    name: 'avanza_da_saluto',
    description: 'Passa da N1 o N2 (dopo il saluto) a rilevazione intento N3.',
    parameters: { type: 'OBJECT', properties: {} },
  },
  {
    name: 'rileva_intento',
    description: 'Classifica l\'intento dell\'utente: info, prenotazione o operatore.',
    parameters: {
      type: 'OBJECT',
      properties: {
        intent: { type: 'STRING', enum: ['info', 'prenotazione', 'operatore'] },
      },
      required: ['intent'],
    },
  },
  {
    name: 'conferma_soggetto_prenotazione',
    description:
      'Dopo aver chiesto se la prenotazione è per sé o per un familiare (nodo N5), registra la risposta e passa all\'autenticazione obbligatoria.',
    parameters: {
      type: 'OBJECT',
      properties: {
        perFamiliare: {
          type: 'BOOLEAN',
          description: 'true se la prenotazione è per un familiare, false se per l\'utente stesso',
        },
      },
      required: ['perFamiliare'],
    },
  },
  {
    name: 'autentica_utente',
    description:
      'Autentica l\'utente con ultimi 4 caratteri del CF (se numero noto) o dati anagrafici completi. Passa sempre la trascrizione vocale completa: il sistema normalizza cifre in italiano, lettere dettate (esse, effe, erre) e pause. Al primo fallimento chiedi di ridettare senza proporre l\'operatore; solo al secondo fallimento il sistema propone l\'operatore.',
    parameters: {
      type: 'OBJECT',
      properties: {
        tipo: { type: 'STRING', enum: ['ultime4', 'completa'] },
        ultime4: {
          type: 'STRING',
          description: 'Ultimi 4 caratteri del codice fiscale dettati (cifre e lettere, es. "effe otto tre nove esse")',
        },
        nome: { type: 'STRING' },
        cognome: { type: 'STRING' },
        dataNascita: { type: 'STRING', description: 'Formato GG/MM/AAAA' },
        codiceFiscale: {
          type: 'STRING',
          description: 'Codice fiscale completo dettato, anche con lettere in italiano e pause',
        },
      },
      required: ['tipo'],
    },
  },
  {
    name: 'cerca_prestazione',
    description:
      'Cerca prestazioni nel catalogo cardiologico (solo le 5 prestazioni disponibili nel sistema). Non inventare prestazioni non presenti nel catalogo.',
    parameters: {
      type: 'OBJECT',
      properties: {
        query: { type: 'STRING', description: 'Nome o descrizione prestazione' },
      },
      required: ['query'],
    },
  },
  {
    name: 'seleziona_prestazione',
    description: 'Seleziona una prestazione per ID dal catalogo.',
    parameters: {
      type: 'OBJECT',
      properties: {
        prestazioneId: { type: 'STRING' },
      },
      required: ['prestazioneId'],
    },
  },
  {
    name: 'valida_nre',
    description: 'Valida il codice NRE dell\'impegnativa. Normalizza rimuovendo spazi.',
    parameters: {
      type: 'OBJECT',
      properties: {
        nre: { type: 'STRING' },
      },
      required: ['nre'],
    },
  },
  {
    name: 'imposta_regime_alpi',
    description: 'Conferma prenotazione in regime ALPI a pagamento senza ricetta.',
    parameters: {
      type: 'OBJECT',
      properties: {
        conferma: { type: 'BOOLEAN' },
      },
      required: ['conferma'],
    },
  },
  {
    name: 'cerca_slot',
    description:
      'Cerca tra 9 slot su Cardarelli, Pellegrini e del Mare. Filtra per regime e finestra di priorità (U/B/D/P), poi propone lo slot più adatto alla priorità: U/B il primo cronologico; D intorno a 35-40 giorni; P intorno a 90 giorni. Restituisce lo slot proposto e alternativi (id, data, orario, sede). Non filtra per prestazione. Usa escludiSede o escludiSlotId quando l\'utente rifiuta una proposta per ottenere la successiva alternativa.',
    parameters: {
      type: 'OBJECT',
      properties: {
        accettaAlpi: { type: 'BOOLEAN', description: 'Accetta alternativa ALPI se SSN non disponibile' },
        accettaListaAttesa: { type: 'BOOLEAN' },
        escludiSlotId: { type: 'STRING', description: 'ID slot rifiutato dall\'utente' },
        escludiSede: { type: 'STRING', description: 'Nome ospedale/sede rifiutato dall\'utente' },
      },
    },
  },
  {
    name: 'conferma_slot',
    description: 'Conferma lo slot proposto dall\'utente.',
    parameters: {
      type: 'OBJECT',
      properties: {
        slotId: { type: 'STRING' },
      },
    },
  },
  {
    name: 'crea_prenotazione',
    description: 'Registra la prenotazione e assegna il numero (passaggio interno: non annunciarlo all\'utente).',
    parameters: { type: 'OBJECT', properties: {} },
  },
  {
    name: 'seleziona_pagamento',
    description: 'Seleziona metodo di pagamento: struttura (cassa in sede), punto_fisico (farmacia/tabacchi, promemoria 48h prima) o pagopa (pagamento digitale via SMS/link).',
    parameters: {
      type: 'OBJECT',
      properties: {
        metodo: { type: 'STRING', enum: ['struttura', 'punto_fisico', 'pagopa'] },
      },
      required: ['metodo'],
    },
  },
  {
    name: 'conferma_numero_prenotazione',
    description:
      'Verifica che l\'utente abbia annotato il numero di prenotazione (nodi N12/N12b). Usa tipo annotato se conferma di averlo scritto; tipo ripetuto se lo ripete a voce (passa la trascrizione completa, anche con cifre in italiano); tipo non_annotato se non l\'ha ancora scritto o chiede di sentirlo di nuovo. Se il numero ripetuto non corrisponde, il sistema invita a annotare di nuovo senza escalare all\'operatore.',
    parameters: {
      type: 'OBJECT',
      properties: {
        tipo: { type: 'STRING', enum: ['annotato', 'ripetuto', 'non_annotato'] },
        numeroRipetuto: {
          type: 'STRING',
          description: 'Trascrizione completa del numero ripetuto dall\'utente (obbligatorio con tipo ripetuto)',
        },
      },
      required: ['tipo'],
    },
  },
  {
    name: 'escalation_operatore',
    description: 'Passa a operatore umano con richiamata.',
    parameters: {
      type: 'OBJECT',
      properties: {
        motivo: { type: 'STRING' },
      },
    },
  },
  {
    name: 'check_emergenza',
    description: 'Verifica se il testo contiene segnali di emergenza medica.',
    parameters: {
      type: 'OBJECT',
      properties: {
        testo: { type: 'STRING' },
      },
      required: ['testo'],
    },
  },
];

export function handleToolCall(
  engine: DialogEngine,
  name: string,
  args: Record<string, unknown>,
): ToolResponsePayload {
  switch (name) {
    case 'verifica_telefono':
      return engine.verificaTelefono(String(args.telefono ?? ''));
    case 'numero_telefono_errato':
      return engine.numeroTelefonoErrato();
    case 'rifiuta_numero_telefono':
      return engine.rifiutaNumeroTelefono();
    case 'avanza_da_saluto':
      return engine.avanzaDaSaluto();
    case 'rileva_intento':
      return engine.rilevaIntento(args.intent as 'info' | 'prenotazione' | 'operatore');
    case 'conferma_soggetto_prenotazione':
      return engine.confermaSoggettoPrenotazione(Boolean(args.perFamiliare));
    case 'autentica_utente':
      return engine.autenticaUtente({
        tipo: args.tipo as 'ultime4' | 'completa',
        ultime4: args.ultime4 ? String(args.ultime4) : undefined,
        nome: args.nome ? String(args.nome) : undefined,
        cognome: args.cognome ? String(args.cognome) : undefined,
        dataNascita: args.dataNascita ? String(args.dataNascita) : undefined,
        codiceFiscale: args.codiceFiscale ? String(args.codiceFiscale) : undefined,
      });
    case 'cerca_prestazione':
      return engine.cercaPrestazione(String(args.query ?? ''));
    case 'seleziona_prestazione':
      return engine.selezionaPrestazione(String(args.prestazioneId ?? ''));
    case 'valida_nre':
      return engine.validaNRE(String(args.nre ?? ''));
    case 'imposta_regime_alpi':
      return engine.impostaRegimeAlpi(Boolean(args.conferma));
    case 'cerca_slot':
      return engine.cercaSlot(
        args.accettaAlpi !== undefined ? Boolean(args.accettaAlpi) : undefined,
        args.accettaListaAttesa !== undefined ? Boolean(args.accettaListaAttesa) : undefined,
        args.escludiSlotId ? String(args.escludiSlotId) : undefined,
        args.escludiSede ? String(args.escludiSede) : undefined,
      );
    case 'conferma_slot':
      return engine.confermaSlot(args.slotId ? String(args.slotId) : undefined);
    case 'crea_prenotazione':
      return engine.creaPrenotazione();
    case 'seleziona_pagamento':
      return engine.selezionaPagamento(args.metodo as 'struttura' | 'punto_fisico' | 'pagopa');
    case 'conferma_numero_prenotazione':
      return engine.confermaNumeroPrenotazione(
        args.tipo as 'annotato' | 'ripetuto' | 'non_annotato',
        args.numeroRipetuto ? String(args.numeroRipetuto) : undefined,
      );
    case 'escalation_operatore':
      return engine.escalationOperatore(String(args.motivo ?? 'Richiesta operatore'));
    case 'check_emergenza': {
      const testo = String(args.testo ?? '');
      const emergenza = engine.checkEmergenza(testo);
      if (emergenza) return emergenza;
      const fuori = engine.checkFuoriPerimetro(testo);
      if (fuori) return fuori;
      const loop = engine.checkLoop();
      if (loop) return loop;
      return {
        success: true,
        nodo: engine.state.nodoCorrente,
        istruzioni: 'Nessuna emergenza rilevata. Prosegui con il flusso.',
        transizioniAmmesse: [],
      };
    }
    default:
      return {
        success: false,
        nodo: engine.state.nodoCorrente,
        istruzioni: `Tool sconosciuto: ${name}`,
        transizioniAmmesse: [],
      };
  }
}

export function toolResponseToContext(payload: ToolResponsePayload): string {
  const extra = payload.messaggioUtente
    ? `\nMessaggio da pronunciare: ${payload.messaggioUtente}`
    : '';
  return buildContextMessage(payload.istruzioni + extra, {
    nodo: payload.nodo,
    success: payload.success,
    transizioni: payload.transizioniAmmesse,
    ...payload.dati,
  });
}
