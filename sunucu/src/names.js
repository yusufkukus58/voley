// Names are typed by players and shown to people they do not know (search, suggestions): the worst words are
// not passed on. No list is complete; it catches the plain cases.

// Small letters without accents, so "İPEK", "ipek" and "ıpek" are found alike.
export const fold = (s) => String(s ?? '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replaceAll('ı', 'i').replaceAll('ß', 'ss');

// Anywhere in the name ...
const PARTS = ['fuck', 'nigger', 'nigga', 'faggot', 'cunt', 'bitch', 'whore', 'pussy', 'hitler', 'rapist', 'porno',
  'orospu', 'siktir', 'sikis', 'sikerim', 'yarrak', 'yarak', 'amcik', 'aminako', 'aminiz', 'gavat', 'pezevenk', 'kahpe', 'ibne',
  'mierda', 'cabron', 'maricon', 'caralho', 'buceta', 'viado', 'foda-se', 'fotze', 'hurensohn', 'wichser', 'arschloch', 'salope', 'encule', 'connard'];
// ... or as a word of its own (harmless inside other words).
const WORDS = ['sex', 'dick', 'cock', 'rape', 'slut', 'shit', 'sik', 'pic', 'nazi', 'puta', 'putas', 'amk', 'aq', 'oc', 'pute', 'porra', 'schlampe', 'isis'];
const LEET = { 0: 'o', 1: 'i', 3: 'e', 4: 'a', 5: 's', 7: 't' };

export function cleanName(s) {
  const name = String(s ?? '').replace(/[^\p{L}\p{N} _-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 14);
  const plain = fold(name).replace(/[013457]/g, (c) => LEET[c]);
  const tight = plain.replace(/[^a-z]/g, '');
  const words = [...fold(name).split(/[^a-z]+/), ...plain.split(/[^a-z]+/)];
  if (!name || PARTS.some((w) => tight.includes(w.replace(/[^a-z]/g, ''))) || words.some((w) => WORDS.includes(w))) return 'PLAYER';
  return name;
}
