import type { NodoId } from '../types';
import { OPENING_GREETING } from './systemPrompt';

export interface NodoDef {
  id: NodoId;
  nome: string;
  obiettivo: string;
  comportamento: string;
  istruzioni: string;
  transizioniAmmesse: string[];
}

export const NODI: Record<NodoId, NodoDef> = {
  N0: {
    id: 'N0',
    nome: 'Saluto e identificazione',
    obiettivo: 'Identificare il chiamante tramite numero di telefono',
    comportamento: 'Saluta calorosamente e chiede il numero di telefono',
    istruzioni:
      `All'apertura pronuncia esattamente: "${OPENING_GREETING}" Attendi che l'utente detti il numero di telefono. Il numero è OBBLIGATORIO: non si può proseguire senza. Se l'utente rifiuta di fornirlo (no, non voglio, preferisco non dirlo, privacy, salta, ecc.), usa rifiuta_numero_telefono. Se detta il numero, ripetilo per conferma. Se l'utente dice che il numero ripetuto non è corretto, usa numero_telefono_errato. Se conferma o detta il numero, usa verifica_telefono. Se la dettatura non è chiara o il numero non è riconoscibile, al primo tentativo fallito chiedi di ridettare con calma senza proporre l'operatore. Solo dopo il secondo tentativo fallito il sistema propone l'operatore.`,
    transizioniAmmesse: ['N1 se telefono noto', 'N2 se telefono non noto', 'N0-rifiutato se rifiuta definitivamente', 'N13 dopo 2 fallimenti di dettatura'],
  },
  'N0-rifiutato': {
    id: 'N0-rifiutato',
    nome: 'Accesso negato',
    obiettivo: 'Bloccare l\'uso del sistema senza numero di telefono',
    comportamento: 'Comunica che il servizio non è utilizzabile e offre operatore',
    istruzioni:
      'L\'utente ha rifiutato di fornire il numero di telefono. Comunica con tono cortese ma fermo che senza il numero non è possibile procedere con prenotazioni o informazioni: il servizio non può essere utilizzato. NON chiedere intenti, prestazioni o autenticazione. Se l\'utente chiede un operatore umano, usa escalation_operatore. Se l\'utente decide di fornire il numero, torna a N0: ripeti per conferma e usa verifica_telefono. Altrimenti saluta e chiudi.',
    transizioniAmmesse: ['N13 se richiede operatore', 'N0 se fornisce telefono', 'fine'],
  },
  N1: {
    id: 'N1',
    nome: 'Utente riconosciuto',
    obiettivo: 'Accogliere l\'utente per nome',
    comportamento: 'Saluta per nome e chiede come può aiutare',
    istruzioni:
      'Dopo verifica_telefono, pronuncia SUBITO il saluto per nome dal profilo (es. "Buongiorno signor Marino" o "Buongiorno signora Russo") e chiedi come puoi aiutarlo oggi. NON dire che il numero è stato riconosciuto, trovato o presente in anagrafica. Quando risponde, usa avanza_da_saluto e poi rileva_intento.',
    transizioniAmmesse: ['N3'],
  },
  N2: {
    id: 'N2',
    nome: 'Utente non riconosciuto',
    obiettivo: 'Accogliere l\'utente con saluto generico',
    comportamento: 'Saluta senza nome e chiede come può aiutare',
    istruzioni:
      'Dopo verifica_telefono, pronuncia SUBITO un saluto generico senza nome, ad esempio "Buongiorno, come posso aiutarla?". NON dire che il numero non è stato trovato, non è in anagrafica o che non conosci l\'utente. NON chiedere registrazione numero. Quando risponde, usa avanza_da_saluto e poi rileva_intento.',
    transizioniAmmesse: ['N3'],
  },
  N3: {
    id: 'N3',
    nome: 'Rilevazione intento',
    obiettivo: 'Capire se vuole info, prenotare o parlare con operatore',
    comportamento: 'Ascolta e classifica l\'intento',
    istruzioni:
      'Chiedi se desidera informazioni sulle prestazioni, prenotare una visita, o parlare con un operatore umano. Se l\'utente vuole prenotare ("voglio prenotare", "prenotazione", ecc.), usa rileva_intento con prenotazione: il sistema passerà a N5 dove DEVI chiedere se la prenotazione è per sé o per un familiare prima di qualsiasi autenticazione.',
    transizioniAmmesse: ['N4 info', 'N5 prenotazione', 'N13 operatore'],
  },
  N4: {
    id: 'N4',
    nome: 'Info generiche',
    obiettivo: 'Rispondere a domande sulle prestazioni',
    comportamento: 'Usa cerca_prestazione per rispondere',
    istruzioni:
      'Rispondi alle domande sulle prestazioni cardiologiche usando cerca_prestazione (solo le 5 prestazioni del catalogo). Non inventare altre prestazioni. Non serve autenticazione. Chiedi se serve altro.',
    transizioniAmmesse: ['N3', 'fine'],
  },
  N5: {
    id: 'N5',
    nome: 'Prenotazione',
    obiettivo: 'Capire se prenota per sé o per altri',
    comportamento: 'Chiede per chi è la prenotazione',
    istruzioni:
      'OBBLIGATORIO: chiedi se la prenotazione è per l\'utente stesso o per un familiare. Attendi la risposta, poi usa conferma_soggetto_prenotazione. NON chiedere ancora codice fiscale, nome o prestazioni.',
    transizioniAmmesse: ['N6'],
  },
  N6: {
    id: 'N6',
    nome: 'Autenticazione',
    obiettivo: 'Verificare l\'identità dell\'assistito',
    comportamento: 'Chiede CF parziale o completo a seconda del numero',
    istruzioni:
      'Autenticazione OBBLIGATORIA prima di procedere. Se il numero di telefono è noto, chiedi gli ultimi quattro caratteri del codice fiscale (possono essere cifre e lettere). Se il numero non è noto, chiedi nome, cognome, data di nascita e codice fiscale completo. Passa la dettatura completa a autentica_utente. Conferma sempre i dati dettati. Al primo tentativo fallito chiedi di ridettare con calma senza proporre l\'operatore. Solo dopo il secondo tentativo fallito comunica che non riesci a riconoscere il codice fiscale e il sistema passa all\'operatore.',
    transizioniAmmesse: ['N7 se autenticato', 'N13 dopo 2 fallimenti'],
  },
  N7: {
    id: 'N7',
    nome: 'Selezione prestazione',
    obiettivo: 'Individuare la prestazione richiesta',
    comportamento: 'Cerca nel catalogo prestazioni',
    istruzioni:
      'Chiedi quale prestazione cardiologica desidera. Usa SOLO cerca_prestazione sul catalogo disponibile (5 prestazioni). Non proporre prestazioni fuori catalogo. Conferma la scelta con l\'utente.',
    transizioniAmmesse: ['N8'],
  },
  N8: {
    id: 'N8',
    nome: 'Verifica ricetta',
    obiettivo: 'Capire se ha impegnativa o prenota senza',
    comportamento: 'Chiede se ha la ricetta medica',
    istruzioni:
      'Chiedi se ha l\'impegnativa medica con il codice NRE o se preferisce prenotare senza ricetta a pagamento.',
    transizioniAmmesse: ['N8a con ricetta', 'N8b senza ricetta'],
  },
  'N8a': {
    id: 'N8a',
    nome: 'Validazione NRE',
    obiettivo: 'Validare l\'impegnativa',
    comportamento: 'Chiede di dettare il NRE',
    istruzioni:
      'Chiedi di dettare il numero NRE della ricetta. Ripeti per conferma. Usa valida_nre. Comunica la finestra di attesa se valido.',
    transizioniAmmesse: ['N9 se valido', 'N8a-err se non valido'],
  },
  'N8a-err': {
    id: 'N8a-err',
    nome: 'Errore NRE',
    obiettivo: 'Gestire NRE non valido',
    comportamento: 'Invita a ridettare o contattare medico',
    istruzioni:
      'Il NRE non è valido. Invita a ridettare con calma. Dopo due tentativi falliti, suggerisci di rivolgersi al medico di base.',
    transizioniAmmesse: ['N8a', 'fine'],
  },
  'N8b': {
    id: 'N8b',
    nome: 'Regime ALPI',
    obiettivo: 'Confermare prenotazione a pagamento',
    comportamento: 'Spiega costi intramoenia e chiede conferma',
    istruzioni:
      'Spiega che senza ricetta la visita è a pagamento in regime ALPI intramoenia. Comunica il costo. Chiedi conferma esplicita. Usa imposta_regime_alpi.',
    transizioniAmmesse: ['N9 se conferma', 'N3 se rifiuta'],
  },
  N9: {
    id: 'N9',
    nome: 'Ricerca slot',
    obiettivo: 'Proporre lo slot più adatto alla priorità',
    comportamento: 'Cerca slot compatibile con regime e priorità impegnativa',
    istruzioni:
      'Usa cerca_slot per trovare disponibilità. Il catalogo ha 9 slot su tre sedi: Ospedale Antonio Cardarelli, Ospedale Pellegrini e Ospedale del Mare. Filtra per regime e finestra di priorità (U/B/D/P), poi propone lo slot più adatto alla priorità impegnativa: U e B il primo disponibile cronologicamente; D uno slot intorno a 35-40 giorni (non il più vicino); P intorno a 90 giorni. Proponi data, ora e ospedale e chiedi conferma. Gli slot non dipendono dalla prestazione. La risposta include alternativi con gli slot compatibili rimanenti, ordinati con la stessa logica.',
    transizioniAmmesse: ['N9a se trovato', 'N9b se nessuno slot'],
  },
  'N9a': {
    id: 'N9a',
    nome: 'Conferma slot',
    obiettivo: 'Confermare lo slot scelto',
    comportamento: 'Attende conferma vocale esplicita',
    istruzioni:
      'Ripeti data, ora e sede. Chiedi conferma esplicita. Usa conferma_slot quando l\'utente accetta. Se l\'utente rifiuta ospedale, orario o data, richiama cerca_slot con escludiSede (nome ospedale) o escludiSlotId (id slot proposto) per proporre la successiva alternativa compatibile dalla lista alternativi.',
    transizioniAmmesse: ['N10 se conferma', 'N9 se rifiuta e cerca alternativa', 'N9b se esaurite'],
  },
  'N9b': {
    id: 'N9b',
    nome: 'Nessuno slot',
    obiettivo: 'Proporre alternative',
    comportamento: 'Propone ALPI o lista d\'attesa',
    istruzioni:
      'Comunica che non ci sono slot SSN. Proponi ALPI a pagamento o inserimento in lista d\'attesa.',
    transizioniAmmesse: ['N9', 'fine'],
  },
  N10: {
    id: 'N10',
    nome: 'Finalizzazione',
    obiettivo: 'Registrare la prenotazione',
    comportamento: 'Registra la prenotazione e passa al pagamento',
    istruzioni:
      'Usa crea_prenotazione senza annunciare passaggi interni (niente generazione, creazione o elaborazione in corso). Subito dopo presenta le opzioni di pagamento.',
    transizioniAmmesse: ['N11'],
  },
  N11: {
    id: 'N11',
    nome: 'Gestione pagamento',
    obiettivo: 'Presentare opzioni di pagamento',
    comportamento: 'Offre tre modalità di pagamento',
    istruzioni:
      'Presenta tre opzioni distinte: 1) pagamento in struttura in cassa il giorno della visita; 2) pagamento in farmacia o tabacchi (punto fisico, NON PagoPA); 3) PagoPA digitale con SMS e link per pagare online. Chiedi la preferenza.',
    transizioniAmmesse: ['N11a struttura', 'N11b punto fisico', 'N11c PagoPA'],
  },
  'N11a': {
    id: 'N11a',
    nome: 'Pagamento in struttura',
    obiettivo: 'Confermare pagamento in cassa',
    comportamento: 'Conferma pagamento il giorno della visita',
    istruzioni:
      'Conferma che pagherà in cassa il giorno della visita. Usa seleziona_pagamento con metodo struttura.',
    transizioniAmmesse: ['N12'],
  },
  'N11b': {
    id: 'N11b',
    nome: 'Punto fisico',
    obiettivo: 'Confermare pagamento punto fisico',
    comportamento: 'Conferma scelta e promemoria 48h',
    istruzioni:
      'Usa seleziona_pagamento con metodo punto_fisico. Conferma la scelta del pagamento in farmacia o tabacchi (NON è PagoPA). Comunica che riceverà un promemoria 48 ore prima dell\'appuntamento.',
    transizioniAmmesse: ['N12'],
  },
  'N11c': {
    id: 'N11c',
    nome: 'PagoPA',
    obiettivo: 'Comunicare link SMS',
    comportamento: 'Informa su SMS con link PagoPA',
    istruzioni:
      'Usa seleziona_pagamento con metodo pagopa. Comunica che riceverà un SMS con link per il pagamento digitale PagoPA online. PagoPA è solo digitale, non un punto fisico.',
    transizioniAmmesse: ['N12'],
  },
  N12: {
    id: 'N12',
    nome: 'Riepilogo e numero prenotazione',
    obiettivo: 'Riepilogare appuntamento e dettare il numero di prenotazione',
    comportamento: 'Riepilogo completo con dettatura lenta del numero',
    istruzioni:
      'Riepiloga data, ora e luogo dell\'appuntamento. Per il numero di prenotazione usa il campo prenotazioneId nei dati: dì qualcosa come "Ora le detto il numero di prenotazione, lo annoti" e pronuncia il numero lentamente, una lettera e un numero alla volta. NON dire che stai generando, creando o elaborando la prenotazione. Conferma il promemoria 48 ore prima se previsto. Poi chiedi se ha annotato il numero: può ripeterlo a voce o confermare che lo ha scritto. NON chiudere ancora la chiamata.',
    transizioniAmmesse: ['N12b'],
  },
  'N12b': {
    id: 'N12b',
    nome: 'Verifica numero prenotazione',
    obiettivo: 'Verificare che l\'utente abbia annotato correttamente il numero',
    comportamento: 'Conferma scritta o ripetizione vocale del numero',
    istruzioni:
      'Attendi che l\'utente confermi di aver scritto il numero oppure che lo ripeta a voce. Usa conferma_numero_prenotazione: se dice di averlo annotato usa tipo annotato; se lo ripete usa tipo ripetuto con la trascrizione completa; se non l\'ha ancora scritto o chiede di sentirlo di nuovo usa tipo non_annotato. Se il numero ripetuto non corrisponde, invitalo con calma a annotare di nuovo e ripeti il numero lentamente: NON escalare all\'operatore. Solo dopo conferma riuscita saluta e chiudi.',
    transizioniAmmesse: ['N12b', 'fine'],
  },
  N13: {
    id: 'N13',
    nome: 'Operatore',
    obiettivo: 'Escalation a operatore umano',
    comportamento: 'Prenota richiamata mock',
    istruzioni:
      'Spiega che un operatore richiamerà a breve. Usa escalation_operatore. Conferma con tono rassicurante.',
    transizioniAmmesse: ['fine'],
  },
};

export function getNodoIstruzioni(nodoId: NodoId): string {
  const nodo = NODI[nodoId];
  return `${nodo.istruzioni} Transizioni ammesse: ${nodo.transizioniAmmesse.join(', ')}.`;
}

export function getNodoContext(nodoId: NodoId): {
  nodo: NodoId;
  nome: string;
  istruzioni: string;
  transizioniAmmesse: string[];
} {
  const nodo = NODI[nodoId];
  return {
    nodo: nodo.id,
    nome: nodo.nome,
    istruzioni: nodo.istruzioni,
    transizioniAmmesse: nodo.transizioniAmmesse,
  };
}
