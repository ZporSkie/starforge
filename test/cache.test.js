// Test kontrak createCache untuk @zporskie/starforge 1.1.1
import { createCache, createMutex, createQueue } from '../index.js';

let pass = 0, fail = 0;
const ok = (cond, name) => {
  if (cond) { pass++; console.log('  PASS', name); }
  else { fail++; console.log('  FAIL', name); }
};

console.log('== kontrak dasar ==');
const c = createCache({ ttl: 60 });
c.set('a', 1);
ok(c.get('a') === 1, 'get set');
ok(c.has('a') === true && c.has('z') === false, 'has');
ok(c.del('a') === true && c.get('a') === undefined, 'del');
ok(c.get('tak-ada') === undefined, 'miss mengembalikan undefined (kontrak Map.get)');
ok(c.delete('z') === false, 'delete miss aman');
c.set('b', 2);
c.flushAll();
ok(c.size === 0, 'flushAll');
c.set('c', 3); c.clear();
ok(c.size === 0 && typeof c.close === 'function', 'clear + close ada');

console.log('== ttl detik ==');
const t = createCache({ ttl: 1 });
t.set('x', 'v');
ok(t.get('x') === 'v', 'belum expired');
await new Promise(r => setTimeout(r, 1100));
ok(t.get('x') === undefined, 'expired setelah 1 detik');

console.log('== max + dispose ==');
const dropped = [];
const m = createCache({ ttl: 60, max: 3, dispose: (v, k) => dropped.push([k, v]) });
m.set('k1', 1); m.set('k2', 2); m.set('k3', 3);
m.get('k1'); // refresh recency k1
m.set('k4', 4); // overflow -> k2 (paling tua) di-evict
ok(m.size === 3, 'max menjaga ukuran');
ok(m.has('k2') === false, 'entri terlama ter-evict');
ok(m.has('k1') === true, 'entri baru-baru dipakai bertahan (LRU)');
ok(dropped.some(([k]) => k === 'k2'), 'dispose dipanggil saat evict');
m.set('k1', 10); // overwrite -> dispose dipanggil untuk nilai lama
ok(dropped.some(([k, v]) => k === 'k1' && v === 1), 'dispose saat overwrite');
m.del('k4');
ok(dropped.some(([k, v]) => k === 'k4' && v === 4), 'dispose saat del');
m.close();
ok(m.size === 0 && dropped.length >= 5, 'close mengosongkan + dispose semua');
m.set('after', 1);
ok(m.get('after') === undefined, 'set setelah close diabaikan');

console.log('== mutex & queue masih jalan ==');
const mx = createMutex();
let seq = [];
ok(typeof mx.isLocked === 'function' && mx.isLocked() === false, 'mutex isLocked awal false');
let unlockGate;
const gate = new Promise(r => { unlockGate = r; });
const held = mx.runExclusive(async () => { await gate; seq.push(1); });
ok(mx.isLocked() === true, 'mutex isLocked true saat ditahan');
unlockGate();
await held;
ok(mx.isLocked() === false, 'mutex isLocked false setelah selesai');
await mx.runExclusive(async () => { seq.push(2); });
ok(seq.join('') === '12', 'mutex runExclusive');
const q = createQueue(2);
const out = await Promise.all([q.add(async () => 'a'), q.add(async () => 'b'), q.add(async () => 'c')]);
ok(out.join('') === 'abc', 'queue add');

console.log(`\nHASIL: ${pass} pass, ${fail} fail`);
process.exit(fail ? 1 : 0);
