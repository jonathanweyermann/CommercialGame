// "Three Points": almost nothing, on purpose. A bowed bass, low piano, a zither, hand drums and cellos in a stone space, D minor with a flat second.
import { Song } from '../band.mjs'; import { mic, bus, add } from '../rig.mjs'; import { eq, comp } from '../dsp.mjs';
const s = new Song('climb', { bpm: 76, level: 0.9, seed: 61, loud: -17.3, tail: 2.6, kbps: 77, buses: { cave: bus.cave, room: bus.live }, glue: { ratio: 1.4, thr: -16 }, form: ['s1', 's2', 's3', 's5', 's4', 'calm', 's6'], tone: [['hp', 34], ['pk', 88, 0.8, -5], ['pk', 1700, 0.6, 4.5], ['hs', 4500, 0.6, 4]] });
s.track('drone', { inst: 'upright', level: -5, vib: 0.05, feel: { late: 0, loose: 14 }, chain: ch => eq(ch, [['hp', 32], ['pk', 700, 1, 5], ['pk', 200, 1, -2]]), send: { cave: -12 } });
s.track('low', { inst: 'piano', level: -4, pan: -0.1, spread: 0.004, feel: { late: 4, loose: 10 }, chain: ch => eq(ch, [['hp', 36], ['pk', 1800, 1, 2]]), send: { cave: -9 } });
s.track('zith', { inst: 'zither', level: -3, pan: 0.32, spread: 0.03, feel: { late: 5, loose: 14, uneven: 0.09 }, chain: ch => eq(ch, [['hp', 190], ['pk', 3600, 1, -2]]), send: { cave: -7 } });
s.track('cello', { inst: 'cellos', level: -3, pan: -0.2, glide: 0.09, vib: 0, feel: { late: 6, loose: 12 }, chain: ch => eq(ch, [['hp', 60], ['pk', 300, 1, -2]]), send: { cave: -9 } });
s.track('glass', { inst: 'bowedvibes', level: -8, pan: 0.2, feel: { late: 0, loose: 20 }, send: { cave: -5 } });
s.track('skin', { kit: 'perc', level: 0, tuning: -2, feel: { late: 2, loose: 7, uneven: 0.06 }, parts: { N: -2, n: -2, m: -1, s: -9 }, chain: ch => eq(ch, [['hp', 45], ['pk', 1500, 1, 3]]), send: { cave: -11, room: -12 } });
s.track('pick', { inst: 'archtop', level: -7, pan: 0.5, vib: 0.2, feel: { late: 3, loose: 7, uneven: 0.06 }, chain: mic({ e: [['hp', 110], ['hs', 4000, 0.7, 2]] }), send: { cave: -11 } });
const PULSE = { M: 'x.......-.......', m: '...o..-....o..-.' }, WALK = { M: 'x.....-.x.......', m: '..-o....o.-...-o', n: '....x.......x..o' };
s.sec('s1', 6, 1, q => {
  q.line('drone', 'D1:16 | _:16 | _:8 .:2 C1:6 | D1:16 | _:16 | _:12 .:4 |', { vel: 0.62 }); q.line('zith', '.:4 D5:2! A4:2 .:2 A#4:2 A4:4 | .:8 F5:2 E5:2 D#5:4 | .:4 D5:2! A4:2 .:2 A#4:2 C5:4 | .:16 | .:4 D5:2! E5:2 F5:2 A5:6 | .:4 D#5:4 D5:8 |', { vel: 0.62, gate: 3 });
  q.line('low', 'D1+D2:16! | .:16 | A#0+A#1:16 | .:8 A1:8 | D1+D2:16! | .:8 D#1+D#2:8 |', { vel: 0.6 }); q.drums('skin', PULSE, { bars: { 6: { M: 'x.......x.......', m: '...o..-......o--' } } });
});
s.sec('s2', 6, 1, q => {
  q.line('cello', '(mp) D3:10 E3:2l F3:4l | A3:12 G3:4l | F3:6 E3:2l D3:8l | D#3:12 D3:4l | A2:8 D3:8l | C#3:12 .:4 |', { vel: 0.6 }); q.line('drone', 'D1:16 | _:16 | A#0:16 | D#1:16 | D1:16 | A1:12 .:4 |', { vel: 0.56 });
  q.line('zith', '.:8 A5:2 F5:2 E5:4 | .:16 | .:10 D5:2 F5:4 | .:4 G5:2 F5:2 D#5:8 | .:16 | .:4 E5:2 C#5:2 A4:8 |', { vel: 0.54, gate: 3 }); q.line('low', 'D1+D2:16 | .:16 | A#0+A#1:16 | .:16 | F1+F2:16 | A0+A1:16 |', { vel: 0.54 }); q.drums('skin', PULSE, { bars: { 3: { M: 'x.......-.....-.', m: '...o..-....o....' }, 6: { M: 'x.......x...x...', m: '..o-..o-......--' } } });
});
s.sec('s3', 6, 2, q => {
  q.line('pick', "D3:2m! A3:1m D3:1m .:1 D4:1m A3:2m D3:2m C4:1m A3:1m .:2 D#4:2 |".repeat(2) + "D3:2m! A#3:1m D3:1m .:1 D4:1m A#3:2m D3:2m C4:1m A#3:1m .:2 A3:2 |" + "D#3:2m! A#3:1m D#3:1m .:1 D#4:1m A#3:2m D#3:2m C#4:1m A#3:1m .:2 A3:2 |" + "D3:2m! A3:1m D3:1m .:1 D4:1m A3:2m D3:2m C4:1m A3:1m .:2 F4:2 |" + "C#3:2m! A3:1m E3:1m .:1 C#4:1m A3:2m E3:2m G4:2 E4:2 C#4:2 |", { vel: 0.64 });
  q.line('low', 'D1+D2:6! .:2 D2:2 .:2 C2:4 | D1+D2:6! .:6 F2:4 | A#0+A#1:6! .:2 A#1:2 .:2 A1:4 | D#1+D#2:6! .:6 D2:4 | D1+D2:6! .:2 D2:2 .:2 F2:4 | A0+A1:6! .:2 C#2:4 E2:4 |', { vel: 0.68 }); q.line('cello', '.:16 | .:8 A3:8 | A#3:12 A3:4l | G3:12 .:4 | F3:8 A3:8l | G3:6 E3:2l C#3:8l |', { vel: 0.56 });
  q.line('drone', 'D1:16 | _:16 | A#0:16 | D#1:16 | D1:16 | A0:16 |', { vel: 0.6 }); q.drums('skin', WALK, { bars: { 6: { M: 'x...x...x...x.x.', m: '..-o..-o..-o....', n: '........x...x.xx' } } });
});
s.sec('s4', 6, 3, q => {
  q.line('cello', "D2+D3:6! E2+E3:2l F2+F3:6l A2+A3:2l | A2+A3:12v G2+G3:4l | A#2+A#3:8! A2+A3:4l G2+G3:4l | D#2+D#3:8 F2+F3:4l G2+G3:4l | A2+A3:8! D3+D4:8l | C#3+C#4:10v .:6 |", { vel: 0.8 });
  q.line('pick', "D3:2m! A3:1m D3:1m D4:1m D3:1m A3:2m D3:2m C4:1m A3:1m D3:2m D#4:2 |".repeat(2) + "A#2:2m! A#3:1m D3:1m D4:1m A#2:1m A#3:2m D3:2m C4:1m A#3:1m A#2:2m A3:2 | D#3:2m! A#3:1m D#3:1m D#4:1m D#3:1m A#3:2m D#3:2m C#4:1m A#3:1m D#3:2m A3:2 | D3:2m! A3:1m D3:1m D4:1m D3:1m A3:2m D3:2m C4:1m A3:1m D3:2m F4:2 | C#3:2m! A3:1m E3:1m C#4:1m C#3:1m A3:2m E3:2m G4:2 E4:2 C#4:2 |", { vel: 0.7 });
  q.line('zith', "D6:2! A5:2 F5:2 A5:2 D6:2 A5:2 E5:2 A5:2 | D6:2! A5:2 F5:2 A5:2 C6:2 A5:2 E5:2 G5:2 | D6:2! A#5:2 F5:2 A#5:2 D6:2 A#5:2 F5:2 D5:2 | D#6:2! A#5:2 G5:2 A#5:2 D#6:2 A#5:2 G5:2 D#5:2 | D6:2! A5:2 F5:2 A5:2 F6:2 D6:2 A5:2 F5:2 | E6:2! C#6:2 A5:2 G5:2 E5:4 .:4 |", { vel: 0.56, gate: 2 });
  q.line('low', 'D1+D2:6! D1+D2:2 .:4 C1+C2:4 | D1+D2:6! D1+D2:2 .:4 F1+F2:4 | A#0+A#1:6! A#0+A#1:2 .:4 A0+A1:4 | D#1+D#2:6! D#1+D#2:2 .:4 D1+D2:4 | D1+D2:6! D1+D2:2 .:4 F1+F2:4 | A0+A1:8! C#1+C#2:8 |', { vel: 0.8 }); q.line('drone', 'D1:16 | _:16 | A#0:16 | D#1:16 | D1:16 | A0:16 |', { vel: 0.72 });
  q.drums('skin', { M: 'X.....x.X..x..x.', m: '..oo-...oo..o...', n: '....X.......X..x' }, { bars: { 6: { M: 'X...X...X.X.X.X.', m: '..oo..oo........', n: '........XXxXXXXX' } } });
});
s.sec('s5', 6, 2, q => {   // one voice, exposed
  q.line('low', 'D3+A3:4 E4:4 F4:8 | C3+G3:4 D4:4 D#4:8 | A#2+F3:4 C4:4 D4:6 F4:2 | A2+E3:4 G3:4 C#4:8 | D3+A3:4 F4:4 A4:8 | A2+E3:4 G4:4 E4:4 C#4:4 |', { vel: 0.6, gate: 1.3 }); q.line('glass', 'A4:16 | G4:16 | F4:16 | E4:16 | D5:16 | C#5:12 .:4 |', { vel: 0.6 }); q.line('drone', '.:16 | .:16 | A#0:16 | A0:16 | D1:16 | A0:12 .:4 |', { vel: 0.55 });
  q.drums('skin', { M: 'x...............', m: '......o.......o.' }, { vel: -0.08, bars: { 5: PULSE, 6: { M: 'x.......x...x...', m: '..o-..o-..o-..--' } } }); q.line('zith', '.:16 | .:12 A#5:2 G5:2 | .:16 | .:12 A5:2 G5:2 | .:16 | .:16 |', { vel: 0.5, gate: 3 });
});
s.sec('s6', 6, 3, q => {
  q.line('cello', "G2+G3:8! A2+A3:4l A#2+A#3:4l | D3+D4:12v C3+C4:4l | A#2+A#3:6! A2+A3:2l G2+G3:8l | A2+A3:12 E3+E4:4l | F3+F4:8! D3+D4:4l A2+A3:4l | A2+E3:4! C#3+A3:4 E3+C#4:8v |", { vel: 0.8 });
  q.line('low', 'G1+G2:6! G1+G2:2 .:4 A#1+A#2:4 | D1+D2:6! D1+D2:2 .:4 F1+F2:4 | D#1+D#2:6! D#1+D#2:2 .:4 G1+G2:4 | A0+A1:6! A0+A1:2 .:4 C#1+C#2:4 | D1+D2:6! D1+D2:2 .:4 F1+F2:4 | A0+A1:4! A0+A1:4! A0+A1:8! |', { vel: 0.8 }); q.line('drone', 'G1:16 | D1:16 | D#1:16 | A0:16 | D1:16 | A0:16 |', { vel: 0.72 });
  q.line('zith', "D6:2! A#5:2 G5:2 A#5:2 D6:2 A#5:2 G5:2 D5:2 | D6:2! A5:2 F5:2 A5:2 D6:2 A5:2 F5:2 A5:2 | D#6:2! A#5:2 G5:2 A#5:2 D#6:2 A#5:2 G5:2 D#5:2 | E6:2! C#6:2 A5:2 C#6:2 E6:2 C#6:2 A5:2 G5:2 | F6:2! D6:2 A5:2 D6:2 F6:2 D6:2 A5:2 F5:2 | E6:4! C#6:4 A5:8 |", { vel: 0.56, gate: 2 });
  q.line('pick', "G2:2m! A#3:1m G3:1m D4:1m G2:1m A#3:2m G3:2m D4:1m A#3:1m G2:2m D4:2 | D3:2m! A3:1m D3:1m D4:1m D3:1m A3:2m D3:2m C4:1m A3:1m D3:2m F4:2 | D#3:2m! A#3:1m G3:1m D#4:1m D#3:1m A#3:2m G3:2m D#4:1m A#3:1m D#3:2m G4:2 | A2:2m! A3:1m E3:1m C#4:1m A2:1m A3:2m E3:2m C#4:1m A3:1m A2:2m E4:2 | D3:2m! A3:1m D3:1m D4:1m D3:1m A3:2m D3:2m C4:1m A3:1m D3:2m F4:2 | A2:4! E3:4 A3:8 |", { vel: 0.7 });
  q.drums('skin', { M: 'X.....x.X..x..x.', m: '..oo-...oo..o...', n: '....X.......X..x' }, { bars: { 4: { M: 'X.....x.X.x.X.x.', m: '..oo-...o..o.o..', n: '....X.......X.xx' }, 6: { M: 'X...X...X.......', m: '..oo..oo........', n: '....X...X.......' } } });
});
s.calm(6, q => {
  q.line('drone', 'D1:16 | _:12 .:4 | A#0:16 | _:12 .:4 | G1:16 | A0:12 .:4 |', { vel: 0.5 }); q.line('zith', 'D5:2 A4:2 F5:4 .:8 | .:8 E5:2 D5:2 A4:4 | A#4:2 F5:2 D5:4 .:8 | .:16 | A#4:2 D5:2 G5:4 .:8 | .:4 E5:2 C#5:2 A4:8 |', { vel: 0.5, gate: 3.2 }); q.line('glass', '.:8 A4:8 | _:16 | .:8 F4:8 | _:16 | D5:16 | E4:12 .:4 |', { vel: 0.55 });
  q.line('low', 'D2:16 | .:16 | A#1:16 | .:16 | G1:16 | A1:16 |', { vel: 0.4 }); q.drums('skin', { M: '-...............', m: '..........o.....' }, { vel: -0.1 });
});
s.heat(4, q => q.drums('skin', { s: 'x.oox.oox.oox.oo', n: '..o...o.x..o..o.', m: 'x..o..x...o.x..o' }, { bars: { 4: { s: 'x.oox.oox.ooxoxo', n: '..o...o.x.xxx.xx', m: 'x..o..x.........' } } }));
s.sting('win', 14, q => { q.line('cello', 'A2+A3:4! D3+D4:10v', { vel: 0.84 }); q.line('low', 'A1+E2:4! D1+D2+A2+F#3:10!', { vel: 0.8 }); q.line('zith', 'A5:2! D6:2 F#5+A5+D6:10', { vel: 0.7, gate: 2 }); q.line('drone', 'A0:4 D1:10', { vel: 0.7 }); q.drums('skin', { M: 'x.x.X.........', n: '..x...........' }); }, 3.4);
s.sting('over', 10, q => { q.line('cello', 'F3:4 D#3:2l D3:4lf', { vel: 0.66 }); q.line('low', 'D#1+D#2+A2:6! D1+D2:4', { vel: 0.74 }); q.drums('skin', { M: 'X.....x...' }); }, 3.4);
s.sting('up', 5, q => { q.line('zith', 'A5:1 D6:4', { vel: 0.66, gate: 2.5 }); q.line('low', 'D3+A3:5', { vel: 0.5 }); q.drums('skin', { n: 'x.x..' }); }, 2.2);
export default s;
