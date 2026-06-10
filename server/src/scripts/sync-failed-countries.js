import { MUSIC_COUNTRIES } from '../config.js';
import { runSync } from './sync-musicbrainz.js';

const RETRY_ISO2 = [
  'NO', 'FI', 'AT', 'CH', 'NZ', 'IN', 'AU', 'CA', 'BR', 'FR', 'JP', 'BE',
];

const countries = MUSIC_COUNTRIES.filter((c) => RETRY_ISO2.includes(c.iso2));

console.log(`Re-syncing ${countries.length} countries with missing/low data...\n`);

runSync(countries).catch((err) => {
  console.error(err);
  process.exit(1);
});
