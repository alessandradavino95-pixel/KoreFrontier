import { writeFileSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));

const sedi = [
  { nome: 'Ospedale Antonio Cardarelli', indirizzo: 'Via A. Cardarelli, 9 - Napoli' },
  { nome: 'Ospedale Santobono', indirizzo: 'Via Mario Fiore, 6 - Napoli' },
  { nome: 'Ospedale del Mare', indirizzo: 'Via Enrico Russo, 11 - Napoli' },
];
const date = [
  'Mercoledì 15 luglio 2025',
  'Lunedì 7 settembre 2025',
  'Venerdì 24 ottobre 2025',
];
const orari = ['09:00', '15:00', '18:00'];
const regimes = ['SSN', 'ALPI'];
const priorita = ['U', 'B', 'D', 'P'];

const slots = [];
let id = 1;
for (const sede of sedi) {
  for (const data of date) {
    for (const orario of orari) {
      for (const regime of regimes) {
        slots.push({
          id: `SLT${String(id).padStart(3, '0')}`,
          data,
          orario,
          sede: sede.nome,
          indirizzo: sede.indirizzo,
          regime,
          priorita_compatibile: priorita,
        });
        id++;
      }
    }
  }
}

writeFileSync(join(__dirname, '../mock/slot.json'), JSON.stringify(slots, null, 2) + '\n');
console.log(`Generated ${slots.length} slots`);
