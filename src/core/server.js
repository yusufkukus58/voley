import { TEST } from '../config/testMode.js';

// Our own small server (sunucu/): finds rivals, keeps the friends list, hands out relay passwords.

export const VERSION = 1; // both players need the same; also in sunucu/src/index.js

// Address of the server, without https. Empty: no FIND A RIVAL, no friends.
// Only in the test app until it has been tried with two phones; then drop the TEST.
const LIVE = TEST ? 'blob-volley.blobvolley.workers.dev' : '';
const DEV = !!import.meta.env?.DEV;
// While developing ?sunucu=localhost:8787 tries the server on this computer (npm run dev in sunucu/).
export const MATCH_SERVER = (DEV && new URLSearchParams(location.search).get('sunucu')) || LIVE;
export const LOCAL = DEV && MATCH_SERVER.startsWith('localhost');
const PLAIN = LOCAL ? '' : 's';

// kind: 'http' or 'ws'
export const serverUrl = (kind, path) => `${kind}${PLAIN}://${MATCH_SERVER}${path}?v=${VERSION}`;
