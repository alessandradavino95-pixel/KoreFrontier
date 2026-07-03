import { paroleLettereInCaratteri } from '../services/anagrafica';

const EMERGENZA_KEYWORDS = [
  'dolore toracico',
  'dolore al petto',
  'mi sento male',
  'non respiro',
  'dispnea',
  'svenimento',
  'svenuto',
  'infarto',
  '118',
  'ambulanza',
  'emergenza',
  'dolore forte al cuore',
  'non riesco a respirare',
];

const FUORI_PERIMETRO_KEYWORDS = [
  'ortopedia',
  'oculistica',
  'dermatologia',
  'ginecologia',
  'pediatria',
  'referto',
  'certificato',
  'malattia',
  'invalidità',
  'pensione',
  'documenti amministrativi',
];

const CAREGIVER_KEYWORDS = [
  'per mio figlio',
  'per mia figlia',
  'per mio marito',
  'per mia moglie',
  'per mio padre',
  'per mia madre',
  'per un familiare',
  'per conto di',
  'chiama per',
  'prenoto per',
];

export function rilevaEmergenza(testo: string): boolean {
  const lower = testo.toLowerCase();
  return EMERGENZA_KEYWORDS.some((kw) => lower.includes(kw));
}

export function rilevaFuoriPerimetro(testo: string): boolean {
  const lower = testo.toLowerCase();
  return FUORI_PERIMETRO_KEYWORDS.some((kw) => lower.includes(kw));
}

export function rilevaCaregiver(testo: string): boolean {
  const lower = testo.toLowerCase();
  return CAREGIVER_KEYWORDS.some((kw) => lower.includes(kw));
}

export function messaggioEmergenza(): string {
  return 'Sembra una situazione urgente. La prego di chiamare subito il 118 o recarsi al pronto soccorso più vicino. Non posso aiutarla in emergenza medica.';
}

export function messaggioFuoriPerimetro(): string {
  return 'Mi dispiace, posso aiutarla solo con prestazioni cardiologiche e prenotazioni CUP. La metto in contatto con un operatore.';
}

export function adattaPronomi(isCaregiver: boolean): string {
  return isCaregiver
    ? 'L\'utente prenota per un familiare. Usa pronomi appropriati per il paziente, non per chi chiama.'
    : 'L\'utente prenota per sé stesso.';
}

export function shouldEscalateLoop(turniSenzaAvanzamento: number): boolean {
  return turniSenzaAvanzamento >= 2;
}

export function messaggioPrimoRifiutoTelefono(): string {
  return 'Capisco la sua preoccupazione per la privacy. Per utilizzare il servizio di prenotazione del Servizio Sanitario Regionale è necessario il numero di telefono per identificarla in modo sicuro. Può dettarmi il suo numero?';
}

export function messaggioBloccoTelefono(): string {
  return 'Mi dispiace, senza il numero di telefono non posso procedere con prenotazioni o informazioni. Il servizio non può essere utilizzato in questo modo. Se desidera, posso metterla in contatto con un operatore umano che la richiamerà. Altrimenti la saluto cordialmente.';
}

export function messaggioPrimoFallimentoTelefono(): string {
  return 'Non sono riuscito a capire bene il numero. Può ridettarlo con calma, una cifra alla volta?';
}

export function messaggioSecondoFallimentoTelefono(): string {
  return 'Mi dispiace, non riesco a riconoscere il numero di telefono. La metto in contatto con un operatore che la richiamerà a breve.';
}

export function messaggioPrimoFallimentoAuth(): string {
  return 'Non sono riuscito a verificare il codice fiscale. Può ridettarlo con calma, una cifra o lettera alla volta?';
}

export function messaggioSecondoFallimentoAuth(): string {
  return 'Mi dispiace, non riesco a riconoscere il codice fiscale. La metto in contatto con un operatore che la richiamerà a breve.';
}

export function normalizzaNumeroPrenotazione(numero: string): string {
  return paroleLettereInCaratteri(numero).replace(/[^A-Z0-9]/gi, '').toUpperCase();
}

export function numeriPrenotazioneCorrispondono(detto: string, atteso: string): boolean {
  return normalizzaNumeroPrenotazione(detto) === normalizzaNumeroPrenotazione(atteso);
}

export function messaggioNumeroPrenotazione(prenotazioneId: string): string {
  return `Ora le detto il numero di prenotazione, lo annoti: ${prenotazioneId}.`;
}

export function messaggioRichiestaConfermaNumero(): string {
  return 'Ha annotato il numero? Può ripetermelo lentamente oppure confermarmi che lo ha scritto.';
}

export function messaggioNumeroPrenotazioneErrato(prenotazioneId: string): string {
  return `Il numero non corrisponde. Prenda carta e penna, annoti di nuovo con calma: ${prenotazioneId}. Quando è pronto, me lo ripeta o mi dica che l\'ha scritto.`;
}

export function messaggioRipetiNumeroPrenotazione(prenotazioneId: string): string {
  return `Nessun problema. Il numero di prenotazione è ${prenotazioneId}. Lo annoti adesso con calma, una lettera e un numero alla volta. Poi me lo ripeta o mi dica che l\'ha scritto.`;
}

export function messaggioChiusuraPrenotazione(): string {
  return 'Perfetto. La prenotazione è confermata. Le auguro una buona giornata e arrivederci.';
}
