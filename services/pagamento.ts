import type { MetodoPagamento } from '../types';

let bookingCounter = 1000;

export function generaNumeroPrenotazione(): string {
  bookingCounter += 1;
  const timestamp = Date.now().toString(36).toUpperCase();
  return `KOR-${timestamp}-${bookingCounter}`;
}

export function generaLinkPagoPA(importo: number): string {
  const codice = Math.random().toString(36).substring(2, 10).toUpperCase();
  return `https://pagopa.mock.it/paga/${codice}?importo=${importo.toFixed(2)}`;
}

export interface PagamentoResult {
  metodo: MetodoPagamento;
  dettaglio: string;
  importo?: number;
}

export function processaPagamento(
  metodo: MetodoPagamento,
  importo?: number,
): PagamentoResult {
  switch (metodo) {
    case 'struttura':
      return {
        metodo,
        dettaglio: 'Pagamento in cassa il giorno della visita.',
        importo,
      };
    case 'punto_fisico':
      return {
        metodo,
        dettaglio:
          'Pagamento presso farmacia o tabacchi (punto fisico). Riceverà un promemoria 48 ore prima dell\'appuntamento.',
        importo,
      };
    case 'pagopa': {
      const link = generaLinkPagoPA(importo ?? 0);
      return {
        metodo,
        dettaglio: `Riceverà un SMS con link per il pagamento digitale PagoPA online: ${link}`,
        importo,
      };
    }
  }
}

export function generaRichiamataOperatore(): string {
  const id = Math.random().toString(36).substring(2, 8).toUpperCase();
  return `RIC-${id}`;
}
