// "Outside Set": surf instrumental in A minor. A wet, twangy lead, a second guitar chopping, a picked baritone doubling the bass, a drummer who loves his toms.
import { Song } from '../band.mjs'; import { guitar, bassRig, drums, bus } from '../rig.mjs';
const s = new Song('surf', { bpm: 159, seed: 23, loud: -16, tail: 1.8, buses: { spring: bus.spring, room: bus.live }, form: ['a1', 'a2', 'b1', 'a3', 'c1', 'toms', 'calm', 'b1', 'a4', 'c2'],
  chords: { Am: 'x02210', G: '320003', F: '133211', E: '022100', C: 'x32010', Dm: 'xx0231', D: 'xx0232', A: 'x02220', 'F#m': '244222', E7: '020100', AmH: '577555', GH: '355433' } });
s.track('kit', { kit: 'rust', level: 1, feel: { late: -2, loose: 6 }, parts: { H: -5, L: -5, O: -5, C: -5, D: -3, P: -6, 1: 1, 2: 1, 3: 1 }, chain: drums({ smash: -10, live: -11, drive: 1.3, e: [['pk', 400, 1, -3], ['hs', 6500, 0.7, 1]] }) });
s.track('bass', { inst: 'bass', level: 0, feel: { late: 0, loose: 5 }, chain: bassRig({ drive: 0.2, grit: -9 }) });
s.track('tic', { inst: 'bass6', level: -8, pan: -0.25, feel: { late: 1, loose: 6 }, chain: guitar('clean', { drive: 0.2, bright: 2 }), send: { spring: -20 } });
s.track('lead', { inst: 'gretsch', level: -0.5, pan: -0.15, vib: 0.38, trem: 1, feel: { late: 2, loose: 6 }, chain: guitar('clean', { drive: 0.22, bright: 3, tank: -7, tone: 4600, decay: 0.66 }), send: { spring: -8 } });
s.track('two', { inst: 'gretsch', level: -6, pan: -0.6, vib: 0.3, feel: { late: 9, loose: 9 }, detune: 0.05, chain: guitar('clean', { drive: 0.3, bright: 1, tank: -10 }), send: { spring: -12 } });
s.track('chop', { inst: 'hofner', level: -5, pan: 0.6, rake: 0.007, feel: { late: 2, loose: 7 }, chain: guitar('clean', { drive: 0.2, bright: 2 }), send: { spring: -15 } });
s.track('sway', { inst: 'hofner', level: -4, pan: 0.35, rake: 0.016, feel: { late: 4, loose: 8 }, chain: guitar('clean', { drive: 0.12, trem: [5.4, 0.6], tank: -12 }), send: { spring: -10 } });

const THEME = 'A2:2! A2:2 B2:2 C3:2 D3:2 E3:4 C3:2 | D3:2 C3:2 B2:2 A2:2 E2:8v | G2:2! G2:2 A2:2 B2:2 C3:2 D3:4 B2:2 | C3:2 B2:2 A2:2 G2:2 F2:4 E2:4 | F2:2! A2:2 C3:2 D#3:2 E3:6 F3:2 | E3:2 D3:2 C3:2 B2:2 A2:4 C3:4 | B2:4s D3:4 C3:2 B2:2 A2:2 G#2:2 | A2:12v E2:2 G#2:2 |';
const ROOTS = 'A1:4! A1:4 E1:4 A1:4 | A1:4 A1:4 E1:4 G1:4 | G1:4! G1:4 D1:4 G1:4 | F1:4 F1:4 E1:4 E1:4 | F1:4! F1:4 C2:4 F1:4 | A1:4 A1:4 E1:4 A1:4 | E1:4! E1:4 B1:4 E1:4 | A1:4 A1:2 C2:2 E2:2 C2:2 B1:2 G#1:2 |', AC = 'Am Am G F:8 E:8 F Am E Am';
const SURF = { K: 'x.......x.x.....', S: '....x.x.....x...', D: 'x.-.x.-.x.-.x.-.' }, FILL = { K: 'x...x...x...x...', S: 'X.x.x.x.........', 1: '........x.x.....', 3: '............x.x.' }, ROLL = { S: 'xoxoXoxo........', 1: '........xoxo....', 3: '............XoXx', K: 'x...x...x...x...' };
s.sec('a1', 8, 2, q => { q.line('lead', THEME, { vel: 0.8 }); q.line('bass', ROOTS, { vel: 0.72 }); q.line('tic', ROOTS, { vel: 0.66, gate: 0.5 }); q.strum('chop', AC, 'D.x.D.DU.UD.D.x.' + 'D.x.D.DU.UD.DUDU', { vel: 0.6 }); q.drums('kit', SURF, { bars: { 1: { ...SURF, C: 'X...............' }, 4: { K: 'x.......x.x.....', S: '....x.x.....xxxx', D: 'x.-.x.-.x.-.....' }, 8: FILL } }); });
s.sec('a2', 8, 2, q => {
  q.line('lead', THEME, { up: 12, vel: 0.78 }); q.line('two', 'E3:2 E3:2 G3:2 A3:2 B3:2 C4:4 A3:2 | B3:2 A3:2 G3:2 E3:2 C3:8v | D3:2 D3:2 E3:2 G3:2 A3:2 B3:4 G3:2 | A3:2 G3:2 F3:2 E3:2 C3:4 B2:4 | C3:2 F3:2 A3:2 B3:2 C4:6 D4:2 | C4:2 B3:2 A3:2 G3:2 E3:4 A3:4 | G#3:4 B3:4 A3:2 G#3:2 E3:2 D3:2 | E3:12v .:4 |', { vel: 0.66 });
  q.line('bass', ROOTS, { vel: 0.74 }); q.line('tic', ROOTS, { vel: 0.68, gate: 0.5 }); q.strum('chop', AC, 'D.x.D.DU.UD.D.x.' + 'D.x.DUDU.UD.DUDU', { vel: 0.6 }); q.drums('kit', SURF, { bars: { 1: { ...SURF, C: 'X...............' }, 4: { K: 'x.......x.x.....', S: '....x.x.x.x.x.x.', D: 'x.-.x.-.........' }, 8: ROLL } });
});
s.sec('b1', 8, 2, q => {
  q.line('lead', 'G4:6! E4:2 C4:4 E4:4 | D4:6 B3:2 G3:4 B3:4 | C4:4 E4:4 A4:6v G4:2 | G#4:8v E4:4 B3:4 | A4:6! F4:2 C4:4 F4:4 | G4:6 E4:2 C4:4 E4:4 | F4:4 D4:4 A4:4 F4:4 | E4:2 F4:2 G#4:2 B4:2 E5:8v |', { vel: 0.76 });
  q.strum('sway', 'C G Am E F C Dm E', 'D-------D---U---' + 'D-------D-U-D---', { vel: 0.6 }); q.strum('chop', 'C G Am E F C Dm E', '....D.......D.U.', { vel: 0.56 });
  const b = 'C2:6! C2:2 G1:4 E1:4 | G1:6 G1:2 D2:4 B1:4 | A1:6! A1:2 E1:4 G1:4 | E1:6 E1:2 G#1:4 B1:4 | F1:6! F1:2 C2:4 A1:4 | C2:6 C2:2 G1:4 E1:4 | D1:6! D1:2 F1:4 A1:4 | E1:4 E1:4 G#1:4 B1:4 |'; q.line('bass', b, { vel: 0.68 }); q.line('tic', b, { vel: 0.6, gate: 0.6 });
  q.drums('kit', { K: 'x.....x.x.......', S: '....x.......x...', D: 'x...x.-.x...x.-.' }, { bars: { 1: { K: 'x.....x.x.......', S: '....x.......x...', C: 'x...............', D: '....x.-.x...x.-.' }, 4: { K: 'x.....x.x.......', S: '....x.......x.x.', D: 'x...x.-.x.......' }, 8: { S: 'x.x.x.x.xxxxXxXx', K: 'x...x...x...x...' } } });
});
s.sec('a3', 8, 3, q => {   // double picking
  q.line('lead', 'A4:8t! C5:4t B4:4t | G4:8t B4:4t A4:4t | F4:8t! A4:4t G4:4t | E4:4t F4:4t G#4:4t B4:4t | A4:8t! E5:4t D5:4t | B4:8t D5:4t C5:4t | A4:4t! G4:4t F4:4t A4:4t | G#4:8t E4:4t G#4:4t |', { vel: 0.72 }); const c = 'Am G F E Am G F E';
  q.line('bass', 'A1:4! A1:4 C2:4 E2:4 | G1:4 G1:4 B1:4 D2:4 | F1:4! F1:4 A1:4 C2:4 | E1:4 E1:4 G#1:4 B1:4 | A1:4! A1:4 C2:4 E2:4 | G1:4 G1:4 B1:4 D2:4 | F1:4! F1:4 A1:4 F1:4 | E1:2 E1:2 F1:2 F1:2 G1:2 G1:2 G#1:2 G#1:2 |', { vel: 0.76 }); q.strum('chop', c, 'D.x.D.x.D.DUD.xU', { vel: 0.64 });
  q.drums('kit', SURF, { vel: 0.04, bars: { 1: { ...SURF, C: 'X...............' }, 5: { ...SURF, C: 'X...............' }, 4: { K: 'x.......x.x.....', S: '....x.x...xxXxxx', D: 'x.-.x.-.........' }, 8: { S: 'XoxoXoxoXoxoXoxo', K: 'x...x...x...x...', 3: 'x...x...x...x...' } } });
});
s.sec('c1', 8, 3, q => {   // out into the sun
  q.line('lead', 'C#5:4! E5:2 C#5:2 A4:4 .:2 A4:2 | C#5:4 B4:2 A4:2 F#4:8v | D5:4! F#5:2 D5:2 A4:4 .:2 F#4:2 | G#4:4 B4:4 E5:8v | C#5:4! E5:2 C#5:2 A4:4 .:2 A4:2 | A4:2 B4:2 C#5:2 E5:2 F#5:8v | F#5:4! D5:4 E5:4 B4:4 | A4:12v .:4 |', { vel: 0.8 });
  q.line('two', 'A4:4 C#5:2 A4:2 E4:4 .:4 | A4:4 G#4:2 F#4:2 C#4:8 | F#4:4 A4:2 F#4:2 D4:4 .:4 | E4:4 G#4:4 B4:8 | A4:4 C#5:2 A4:2 E4:4 .:4 | F#4:2 G#4:2 A4:2 C#5:2 C#5:8 | D5:4 A4:4 G#4:4 G#4:4 | E4:12 .:4 |', { vel: 0.66 });
  const c = 'A F#m D E A F#m D:8 E:8 A', b = 'A1:4! A1:4 C#2:4 E2:4 | F#1:4 F#1:4 A1:4 C#2:4 | D2:4! D2:4 A1:4 F#1:4 | E1:4 E1:4 G#1:4 B1:4 | A1:4! A1:4 C#2:4 E2:4 | F#1:4 F#1:4 A1:4 C#2:4 | D2:4! D2:4 E1:4 E1:4 | A1:4 E1:4 A1:2 B1:2 C#2:2 E2:2 |'; q.strum('chop', c, 'D.x.D.DU.UD.DUDU', { vel: 0.66 }); q.line('bass', b, { vel: 0.76 }); q.line('tic', b, { vel: 0.68, gate: 0.5 });
  q.drums('kit', { K: 'x.......x.x.....', S: '....x.x.....x...', O: 'x...x...x...x...' }, { bars: { 1: { K: 'x.......x.x.....', S: '....x.x.....x...', C: 'X...............', O: '....x...x...x...' }, 8: ROLL } });
});
s.sec('toms', 8, 3, q => {   // the drummer's turn, over one note
  q.line('bass', 'A1:2! A1:2 A1:2 A1:2 A1:2 A1:2 A1:2 A1:2 | A1:2 A1:2 A1:2 A1:2 A1:2 A1:2 G1:2 G#1:2 | A1:2! A1:2 A1:2 A1:2 A1:2 A1:2 A1:2 A1:2 | A1:2 A1:2 A1:2 A1:2 C2:2 C2:2 B1:2 B1:2 | D2:2! D2:2 D2:2 D2:2 D2:2 D2:2 D2:2 D2:2 | D2:2 D2:2 D2:2 D2:2 F2:2 F2:2 E2:2 D2:2 | E1:2! E1:2 E1:2 E1:2 E1:2 E1:2 E1:2 E1:2 | E1:2 E1:2 F1:2 F1:2 G1:2 G1:2 G#1:2 G#1:2 |', { vel: 0.7, gate: 0.8 });
  q.line('lead', '.:16 | .:8 A2:8vf | .:16 | .:4 E3:2s C3:2 A2:8v | .:16 | .:8 D3:8vf | E2:4! F2:4 E2:4 F2:4 | G#2:2 B2:2 D3:2 F3:2 G#3:2 B3:2 D4:2 E4:2 |', { vel: 0.8 }); q.strum('chop', 'Am:64 Dm:32 E:32', 'D...............|................', { vel: 0.7 });
  q.drums('kit', { 3: 'xoxoXoxoxoxoXoxo', K: 'x...x...x...x...', P: '....-.......-...' }, { bars: { 1: { 3: 'xoxoXoxoxoxoXoxo', K: 'x...x...x...x...', C: 'X...............' }, 2: { 3: 'xoxoXo..xo..Xo..', 1: '......xx..xx..xx', K: 'x...x...x...x...', P: '....-.......-...' }, 4: { 3: 'xoxo....xoxo....', 1: '....XoXo....XoXo', K: 'x...x...x...x...' }, 5: { 1: 'xoxoXoxoxoxoXoxo', K: 'x...x...x...x...', P: '....-.......-...' }, 6: { 1: 'xoxoXo..xo..Xo..', 3: '......xx..xx..xx', K: 'x...x...x...x...', P: '....-.......-...' }, 7: { S: 'xoxoXoxoxoxoXoxo', 3: 'x...x...x...x...', K: 'x...x...x...x...' }, 8: { S: 'XoXoXoXoXxXxXXXX', 3: 'x...x...x.x.x.x.', K: 'x...x...x...x...' } } });
});
s.sec('a4', 8, 3, q => {
  q.line('lead', THEME.replace('E2:8v', 'E2:4 A2:2 C3:2').replace('A2:12v', 'A2:12t'), { up: 12, vel: 0.82 }); q.line('two', THEME, { vel: 0.74 }); q.line('bass', ROOTS, { vel: 0.78 }); q.line('tic', ROOTS, { vel: 0.7, gate: 0.5 }); q.strum('chop', AC, 'DUx.D.DU.UD.DUxU', { vel: 0.66 });
  q.drums('kit', SURF, { vel: 0.05, bars: { 1: { ...SURF, C: 'X...............' }, 3: { ...SURF, C: 'x...............' }, 4: { K: 'x.......x.x.....', S: '....x.x...x.XxXx', D: 'x.-.x.-.x.......' }, 5: { ...SURF, C: 'X...............' }, 8: FILL } });
});
s.sec('c2', 8, 3, q => {   // the same sun, a tone higher, with the tune picked double
  q.line('lead', 'D#5:4t! F#5:4t B4:6 B4:2 | D#5:4 C#5:2 B4:2 G#4:8v | E5:4t! G#5:4t B4:6 G#4:2 | A#4:4 C#5:4 F#5:8v | D#5:4t! F#5:4t B4:6 B4:2 | B4:2 C#5:2 D#5:2 F#5:2 G#5:8v | G#5:4! E5:4 F#5:4 C#5:4 | B4:6v A4:2 G#4:2 F#4:2 E4:4 |', { vel: 0.82 }); s.chords.B ??= '799877'; s.chords['G#m'] ??= '466444'; s.chords.EH ??= 'x79997'; s.chords['F#'] ??= '244322';
  const b = 'B1:4! B1:4 D#2:4 F#2:4 | G#1:4 G#1:4 B1:4 D#2:4 | E1:4! E1:4 G#1:4 B1:4 | F#1:4 F#1:4 A#1:4 C#2:4 | B1:4! B1:4 D#2:4 F#2:4 | G#1:4 G#1:4 B1:4 D#2:4 | E1:4! E1:4 F#1:4 F#1:4 | B1:4 B1:4 A1:4 G#1:4 |'; q.strum('chop', 'B G#m EH F# B G#m EH:8 F#:8 B', 'DUx.D.DU.UD.DUDU', { vel: 0.68 }); q.line('bass', b, { vel: 0.78 }); q.line('tic', b, { vel: 0.7, gate: 0.5 });
  q.drums('kit', { K: 'x.......x.x.....', S: '....x.x.....x...', O: 'x...x...x...x...' }, { vel: 0.03, bars: { 1: { K: 'x.......x.x.....', S: '....x.x.....x...', C: 'X...............', O: '....x...x...x...' }, 5: { K: 'x.......x.x.....', S: '....x.x.....x...', C: 'X...............', O: '....x...x...x...' }, 8: { K: 'x...x...x...x...', S: 'X.x.x.x.XxXxXxXx' } } });
});
s.calm(8, q => {   // floating behind the break
  q.strum('sway', 'Am Dm G C F Dm E E7', 'D-------D-------' + 'D-------D---U---', { vel: 0.5 }); q.line('lead', 'E4:8v C4:4 A3:4 | F4:8v D4:4 A3:4 | D4:6 B3:2 G3:8v | E4:12v .:4 | C4:6 A3:2 F3:4 A3:4 | D4:8v F4:4 E4:4 | E4:8v D4:4 B3:4 | G#3:12v .:4 |', { vel: 0.56 });
  q.line('bass', 'A1:12 E1:4 | D2:12 A1:4 | G1:12 D2:4 | C2:12 G1:4 | F1:12 C2:4 | D2:8 A1:8 | E1:12 B1:4 | E1:8 G#1:8 |', { vel: 0.5 }); q.drums('kit', { K: 'x...............', X: '........x.......', W: 'x...-...-...-...' }, { vel: -0.14, bars: { 8: { K: 'x...............', X: '........x.......', C: '................', 3: '..........o.-.x.' } } });
});
s.track('hot', { kit: 'perc', level: 0, feel: { late: -1, loose: 5 }, parts: { c: -3 }, send: { room: -12 } }); s.heat(4, q => q.drums('hot', { t: 'x.-.X.-.x.-.X.-.', c: '....x.......x...' }, { bars: { 4: { t: 'x.-.X.-.x-x-X-x-', c: '....x.x.....x...' } } }));
s.sting('win', 24, q => { q.strum('chop', 'A:8 D:4 E:4 A:8', 'D.DUD.DUD-..D-..D-------', { vel: 0.8 }); q.line('lead', 'E5:4t! C#5:4t D5:4t E5:4t A5:8v', { vel: 0.85 }); q.line('bass', 'A1:4! C#2:4 D2:4 E2:4 A1:8!'); q.drums('kit', { K: 'x...x...x...x...X.......', S: 'xoxoXoxoxoxoXxXx........', C: '................X.......' }); }, 2.4);
s.sting('over', 16, q => { q.line('lead', 'E3:2! C3:2 B2:2 A2:2 E2:8vf', { vel: 0.8 }); q.strum('chop', 'Am:16', 'D-......D-------', { vel: 0.7 }); q.line('bass', 'A1:4! G1:2 F1:2 E1:8f'); q.drums('kit', { 1: 'xx..............', 3: '..xxx...........', K: '........X.......', C: '........x.......' }); }, 2.4);
s.sting('up', 8, q => { q.line('lead', "A4:2t! C#5:2t E5:4v", { vel: 0.8 }); q.strum('chop', 'A:8', 'D.DUD---', { vel: 0.7 }); q.drums('kit', { S: 'xoxoX...', C: '....x...' }); }, 1.4);
export default s;
