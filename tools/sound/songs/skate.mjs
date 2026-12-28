// "Curb Cut": a loose punk-funk trio in E, recorded in a garage. Two guitars, bass and a big old kit.
import { Song } from '../band.mjs'; import { guitar, bassRig, drums, bus } from '../rig.mjs';
const s = new Song('skate', { bpm: 108, swing: 0.13, seed: 11, form: ['a1', 'a2', 'b1', 'a3', 'b2', 'solo', 'b1'], loud: -16, tail: 1.6, buses: { spring: bus.spring, room: bus.live },
  chords: { 'E9#': 'x7678x', E9: 'x76777', A9: 'xcbccc', D9: 'x54555', G9: 'xa9aaa', 'B7#': 'x2123x', E5: '022xxx', G5: '355xxx', A5: '577xxx', C5: '8aaxxx', B5: '799xxx', D5: 'x577xx', F5: '133xxx', Em: '022000', G: '320003', Am7: 'x02010', C: 'x32010', Bm: 'x24432', D: 'xx0232' } });
s.track('kit', { kit: 'rust', level: 1.5, feel: { late: 4, loose: 6 }, parts: { K: 1.5, S: 1, H: -4, L: -4, Q: -4, O: -4, C: -5, D: -4, P: -5, X: 2 }, chain: drums({ smash: -8, live: -15, e: [['pk', 380, 1, -3], ['hs', 6000, 0.7, -1]] }) });
s.track('bass', { inst: 'bass', level: 0.5, vib: 0.12, feel: { late: 1, loose: 6 }, chain: bassRig({ drive: 0.5, grit: -5 }) });
s.track('chop', { inst: 'hofner', level: -5, pan: 0.55, rake: 0.006, feel: { late: -2, loose: 6, uneven: 0.07 }, chain: guitar('clean', { drive: 0.28, bright: 1 }), send: { room: -20 } });
s.track('lead', { inst: 'gretsch', level: -3, pan: -0.35, vib: 0.35, spread: 0.008, feel: { late: 8, loose: 8 }, chain: guitar('crunch', { drive: 0.32, bright: 1 }), send: { spring: -15 } });
s.track('wall', { inst: 'gretsch', level: -4.5, pan: -0.75, rake: 0.005, touch: 0.05, feel: { late: 3, loose: 7 }, chain: guitar('crunch', { drive: 0.55 }), send: { room: -20 } });
s.track('wall2', { inst: 'hofner', level: -4.5, pan: 0.75, rake: 0.005, touch: 0.05, detune: 0.05, feel: { late: 6, loose: 9 }, chain: guitar('crunch', { drive: 0.45, mid: 2, bright: 1 }), send: { room: -20 } });

const RIFF = `E1:3! .:1 E1:1 G1:1, A1:2' B1:2 .:2 D2:1 E2:1' D2:2 | E1:2! E1:1, x:1 .:2 E2:1' D2:1 B1:2 A1:1 G1:1 E1:2 x:1 D1:1 |`;
const RIFF2 = `E1:3! .:1 E1:1 G1:1, A1:2' B1:2 .:1 x:1 D2:1 E2:1' D2:1 B1:1 | E1:2! .:2 E1:1, G1:1 A1:1' A#1:1 B1:2 .:2 B1:1 D2:1 E2:2f |`;
const TURN = `A1:3! .:1 A1:1 C2:1, D2:2' E2:2 .:2 C2:1 A1:1' G1:2 | B1:3! B1:1' .:2 B1:2 A1:2' F#1:2 D#1:2 B1:2' |`;
const BEAT = { K: 'x..x....-.x.....x..x..x...x.....', S: '....X..o.o..X..o....X..o.o.oX...', H: 'x.-.x.-.x.-.x.-.x.-.x.-.x.-.x...', O: '..............................x.' };
const CHOP = 'x.xD.x.xxD.x.x.u' + '.xxD.x.xx.D-..xu', CHOP2 = 'D..x.xD.x.xxD.x.' + '.x.xD.xxD-..x.xx';

s.sec('a1', 8, 2, q => {
  q.line('bass', RIFF + RIFF2 + RIFF + TURN, { vel: 0.72 }); q.strum('chop', 'E9#', CHOP, { steps: 96, vel: 0.62 }); q.strum('chop', 'A9 B7#', 'D..x.xD.x.xxD.x.' + 'D-..D-.x.xD-D-..', { t: 96, steps: 32, vel: 0.66 });
  q.line('lead', `.:16 | .:8 E4:1' G4:1' A4:1b _:1 G4:2 E4:2' | .:16 | .:8 B4:2v A4:1 G4:1 E4:1 D4:1 E4:2v | .:16 | .:6 D4:2 E4:1' G4:1' A4:2b B4:1 A4:1 G4:1 E4:1 | .:16 | .:16 |`, { vel: 0.68 });
  q.drums('kit', BEAT, { bars: { 1: { K: 'x..x....-.x.....', S: '....X..o.o..X..o', C: 'X...............', H: '....x.-.x.-.x.-.' }, 8: { K: 'x..x..x.x.......', S: '....X..o....X.XX', H: 'x.-.x.-.x.......', 1: '..........xx....', 3: '................' } } });
});
s.sec('a2', 8, 2, q => {
  q.line('bass', RIFF2 + RIFF + RIFF2 + TURN, { vel: 0.72 }); q.strum('chop', 'E9 E9#', CHOP2 + CHOP, { steps: 96, vel: 0.6 }); q.strum('chop', 'A9 B7#', 'x.xD.xxD-..xD.x.' + 'D-D-..x.D-.xD-U-', { t: 96, steps: 32, vel: 0.66 });
  // the hook, asked and answered
  q.line('lead', `E4:2! G4:1 A4:1 _:2 B4:2' .:2 A4:1 G4:1 A4:2 E4:2' | .:4 D4:1 E4:1 G4:2 E4:4v .:4 | E4:2! G4:1 A4:1 _:2 B4:2' .:2 D5:2 B4:1 A4:1 G4:2 | A4:4b B4:1 A4:1 G4:2 E4:4v .:4 | E4:2! G4:1 A4:1 _:2 B4:2' .:2 A4:1 G4:1 A4:2 E4:2' | .:4 E4:1 G4:1 A4:1 A#4:1 B4:4v .:4 | C5:3s A4:1 _:2 E4:2 G4:2 A4:2 C5:2 A4:2 | B4:4! D#5:4b F#5:4v _:2 .:2 |`, { vel: 0.74 });
  q.drums('kit', BEAT, { bars: { 4: { K: 'x..x....-.x..x..', S: '....X..o.o..X.o.', H: 'x.-.x.-.x.-.....', O: '............x...' }, 8: { K: 'x...x...x...x...', S: '..X...X...X.XXXX', C: 'x...............' } } });
});
s.sec('b1', 8, 3, q => {
  const P = 'D-D-D-DD-D-D-D-U'; q.strum('wall', 'E5 G5 A5 C5:8 B5:8', P, { vel: 0.78 }); q.strum('wall2', 'E5 G5 A5 C5:8 B5:8', 'D--D--DD-D-D-DD-', { vel: 0.76 });
  q.line('bass', `E1:2! E1:2 E1:2 E1:1 E1:2 E1:1 D1:2 E1:2 F#1:2 | G1:2! G1:2 G1:2 G1:1 G1:2 G1:1 D2:2 B1:2 G1:2 | A1:2! A1:2 A1:2 A1:1 A1:2 A1:1 E2:2 D2:2 A1:2 | C2:2! C2:2 C2:2 C2:2 B1:2! B1:2 A1:2 F#1:2 | E1:2! E1:2 E1:2 E1:1 E1:2 E1:1 D1:2 E1:2 F#1:2 | G1:2! G1:2 G1:2 G1:1 G1:2 G1:1 A1:2 B1:2 D2:2 | A1:2! A1:2 A1:2 A1:1 A1:2 A1:1 G1:2 A1:2 B1:2 | C2:2! C2:2 D2:2 D2:2 B1:2! D2:2 D#2:2 E2:2 |`, { vel: 0.74 });
  q.line('lead', `E5:3! D5:3 B4:4v .:2 B4:2 D5:2 | B4:5v A4:1 G4:2 .:4 G4:2 A4:2 | A4:3! B4:3 D5:4v E5:2 D5:2 B4:2 | C5:6s B4:2 F#4:6v .:2 | E5:3! D5:3 B4:4v .:2 E5:2 G5:2 | D5:6v B4:2 G4:4 A4:2 B4:2 | A4:3! C5:3 D5:2b E5:4v D5:2 A4:2 | G5:4s E5:2 D5:2 B4:8v |`, { vel: 0.78 });
  q.drums('kit', { K: 'x..x..x.x..x..x.', S: '....X.......X..o', D: 'x.-.x.-.x.-.x.-.' }, { bars: { 1: { C: 'X...............', K: 'x..x..x.x..x..x.', S: '....X.......X..o', D: '....x.-.x.-.x.-.' }, 5: { C: 'X...............', K: 'x..x..x.x..x..x.', S: '....X.......X...', D: '....x.-.x.-.x.-.' }, 4: { K: 'x..x..x.x..x..x.', S: '....X..o....X.o.', D: 'x.-.x.-.x.-.x...', B: '............x.x.' }, 8: { K: 'x...x...x..x..x.', S: '....X..XX...X..f', D: 'x.-.x...........', 1: '..........xx....', 3: '.............xx.' } } });
});
s.sec('a3', 8, 1, q => {   // the guitar stops and the bass talks
  q.line('bass', `E1:3! .:1 E2:1' D2:1 B1:1 A1:1 G1:2' E1:2 .:4 | .:2 E1:1 G1:1 A1:1 A#1:1 B1:2' D2:2 B1:1 A1:1 G1:2 E1:2 | E1:3! .:1 E2:1' E2:1, D2:1 E2:1 G2:2v E2:2' D2:2 B1:2 | A1:2! A#1:1 B1:1 .:2 G1:1 A1:1 E1:4 x:1 x:1 D1:2 |` + RIFF + TURN, { vel: 0.76 });
  q.strum('chop', 'E9#', 'x.......x...x.x.' + '....x.x.....D-..', { steps: 64, vel: 0.52 }); q.strum('chop', 'E9#', CHOP, { t: 64, steps: 32, vel: 0.6 }); q.strum('chop', 'A9 B7#', 'D..x.xD.x.xxD.x.' + 'D-..D-..D-x.U-xx', { t: 96, steps: 32, vel: 0.66 });
  q.line('lead', `.:16 | .:16 | .:16 | .:16 | .:4 B3:1 D4:1 E4:2 .:2 G4:1 E4:1 D4:2 B3:2 | .:16 | .:4 E4:2 G4:2 A4:2b G4:1 E4:1 D4:2 C4:2 | B3:4 D#4:2 F#4:2 A4:4v .:4 |`, { vel: 0.66 });
  q.drums('kit', BEAT, { bars: { 1: { K: 'x..x....x.......', X: '....x.......x...', H: 'x.o.-.o.x.o.-.o.' }, 2: { K: '..x....x..x.....', X: '....x.......x..x', H: 'x.o.-.o.x.o.-.o.' }, 3: { K: 'x..x....x.......', X: '....x.......x...', H: 'x.o.-.o.x.o.-...', O: '..............-.' }, 4: { K: 'x.....x.x...xx..', S: '....X..o.o..X.oX', H: 'x.-.x.-.x.-.....' }, 8: { K: 'x..x..x.x...x...', S: '....X..o.o.ooXXX', H: 'x.-.x.-.x.......' } } });
});
s.sec('b2', 8, 3, q => {
  const P = 'D-D-D-DD-D-D-D-U'; q.strum('wall', 'E5 G5 A5 C5:8 B5:8 E5 G5 C5 D5:8 B5:8', P, { vel: 0.8 }); q.strum('wall2', 'E5 G5 A5 C5:8 B5:8 E5 G5 C5 D5:8 B5:8', 'D--D--DD-D-D-DD-', { vel: 0.78 });
  q.line('bass', `E1:2! E1:2 E2:1' E1:1 E1:1 G1:2 A1:1 B1:2 D2:2 E2:2 | G1:2! G1:2 G2:1' G1:1 G1:2 A1:2 B1:2 D2:2 B1:2 | A1:2! A1:2 A2:1' A1:1 A1:2 B1:2 C2:2 E2:2 C2:2 | C2:2! C2:2 C2:2 C2:2 B1:2! B1:2 F#1:2 D#1:2 | E1:2! E1:2 E1:2 E1:1 E1:2 E1:1 D1:2 E1:2 F#1:2 | G1:2! G1:2 G1:2 G1:1 G1:2 G1:1 D2:2 B1:2 G1:2 | C2:2! C2:2 C2:2 C2:1 C2:2 C2:1 G1:2 A1:2 B1:2 | D2:2! D2:2 D2:2 D2:2 B1:2! B1:2 B1:1 A1:1 F#1:2 |`, { vel: 0.76 });
  q.line('lead', `E5+B5:3! D5+A5:3 B4+G5:4 .:2 B4+F#5:2 D5+A5:2 | B4+G5:6 A4+E5:2 G4+D5:4 .:4 | A4+E5:3! B4+G5:3 D5+A5:4 E5+B5:2 D5+A5:2 B4+G5:2 | C5+G5:6 B4+F#5:2 F#4+D#5:6 .:2 | (f) E5:2! E5:1 G5:1b _:4 E5:2 D5:2 B4:4v | D5:2 E5:2 D5:1 B4:1 A4:2 G4:4v B4:2 D5:2 | E5:3! G5:3 A5:6bv G5:2 E5:2 | F#5:4! E5:2 D5:2 D#5:4 B4:4v |`, { vel: 0.76 });
  q.drums('kit', { K: 'x..x..x.x..x..x.', S: '....X.......X..o', O: '-...-...-...-...', D: '..-...-...-...-.' }, { bars: { 1: { C: 'X...............', K: 'x..x..x.x..x..x.', S: '....X.......X..o', O: '....-...-...-...', D: '..-...-...-...-.' }, 5: { C: 'X.......-.......', K: 'x..x..x.x..x..x.', S: '....X.......X..o', D: '..-.-.-...-.-.-.' }, 4: { K: 'x.x...x.x..x..x.', S: '....X..o....X.XX', O: '-...-...-.......' }, 8: { K: 'x..x..x.x.x.x.x.', S: '....X..o.X.XX.XX', C: 'x...............', D: '..-.-.-.........' } } });
});
s.sec('solo', 8, 3, q => {
  q.line('bass', RIFF + RIFF2 + RIFF2 + TURN, { vel: 0.76 }); q.strum('chop', 'E9 E9#', CHOP2 + CHOP, { steps: 96, vel: 0.62 }); q.strum('wall2', 'A5 B5', 'D--D--D-D-D-D-D-' + 'D-..D-..D-D-D-D-', { t: 96, steps: 32, vel: 0.74 });
  q.line('lead', `(mf) B4:2b _:4 A4:1 G4:1 E4:4v .:2 E4:1 G4:1 | A4:1b _:1 G4:1 E4:1 G4:1 A4:1 B4:1' B4:1' D5:3b B4:1 A4:2 G4:2 | (f) E5:1' E5:1' D5:1b _:1 E5:1' E5:1' D5:1b _:1 B4:1 D5:1 B4:1 A4:1 G4:1 A4:1 B4:1 D5:1 | E5:6bv D5:1 B4:1 A4:1 G4:1 E4:4v .:2 | G5:2b _:2 E5:1 D5:1 B4:1 D5:1 E5:2 G5:1' G5:1' A5:3b _:1 | G5:1 E5:1 D5:1 B4:1 D5:1 B4:1 A4:1 G4:1 A4:1 G4:1 E4:1 D4:1 E4:4v | (ff) A4:1 C5:1 E5:1 A5:1 G5:2b E5:1 C5:1 A4:1 C5:1 D5:1 E5:1 G5:2 A5:2b | B5:6bv A5:1 F#5:1 D#5:2 B4:2 A4:2 F#4:2f |`, { vel: 0.8 });
  q.drums('kit', BEAT, { vel: 0.04, bars: { 1: { K: 'x..x....-.x.....', S: '....X..o.o..X..o', C: 'X...............', D: '....x.-.x.-.x.-.' }, 3: { K: 'x..x..x.-.x..x..', S: '....X..o.o..X..o', D: 'x.-.x.-.x.-.x.-.' }, 4: { K: 'x..x....x.x.....', S: '....X..o.o.oX.XX', D: 'x.-.x.-.x.......' }, 5: { K: 'x..x..x.-.x..x..', S: '....X..o.o..X..o', C: 'X...............', D: '....x.-.x.-.x.-.' }, 6: { K: 'x..x..x.-.x..x..', S: '....X..o.o..X..o', D: 'x.-.x.-.x.-.x.-.' }, 7: { K: 'x..x..x.x..x..x.', S: '....X..o....X..o', D: 'x.-.x.-.x.-.x.-.' }, 8: { K: 'x...x...x.......', S: '....X..o.XX.....', C: 'x...............', 1: '...........xx...', 3: '.............xXX' } } });
});
// the quiet one: also the breakdown between louder sections
s.calm(8, q => {
  q.line('bass', `E1:6 .:2 B1:2 D2:2 E2:4 | G1:6 .:2 D2:2 B1:2 G1:4 | A1:6 .:2 E2:2 C2:2 A1:4 | B1:6 .:2 A1:2 F#1:2 D#1:4 | E1:6 .:2 G1:2 A1:2 B1:4 | C2:6 .:2 B1:2 G1:2 E1:4 | A1:4 B1:2 C2:6 A1:4 | B1:8 D#2:2 B1:2 A1:2 F#1:2 |`, { vel: 0.5 });
  q.pick('chop', 'Em G Am7 Bm Em C Am7 B7#', '6.3.2.1.3.2.1.2.' + '6.3.2.3.1.2.3.1.', { vel: 0.5 });
  q.line('lead', `.:16 | .:4 B4:4v A4:2 G4:2 D4:4v | .:8 E4:2 G4:2 A4:4v | .:8 F#4:4v .:4 | .:4 B4:4v D5:2 B4:2 A4:4 | G4:8v .:8 | E4:4 G4:2 A4:6v G4:4 | F#4:8v .:8 |`, { vel: 0.5 });
  q.drums('kit', { K: 'x.........-.....', X: '....x.......x...', W: 'x.-.-.-.x.-.-.-.' }, { vel: -0.12, bars: { 8: { K: 'x.........-...-.', X: '....x...........', W: 'x.-.-.-.x.......', S: '..........o.oo-x' } } });
});
s.heat(4, q => { q.drums('hot', { t: 'x.-.X.-.x.-.X.-o', s: 'xoxoxoxoxoxoxoxo' }, { bars: { 4: { t: 'x.-.X.-.x.-xX-x-', s: 'xoxoxoxoxoxoxoxo' } } }); q.drums('claps', { c: '....x.......x...' }); });
s.track('hot', { kit: 'perc', level: 0, feel: { late: -2, loose: 5 }, parts: { s: -5 }, send: { room: -14 } }); s.track('claps', { kit: 'perc', level: 0, feel: { late: 6, loose: 6 }, send: { room: -10 } });
s.sting('win', 16, q => { q.strum('wall', 'E5:4 G5:4 A5:4 E5:4', 'D-..D-..D-..D---', { vel: 0.85 }); q.strum('wall2', 'E5:4 G5:4 A5:4 E5:4', 'D-..D-..D-..D---', { vel: 0.85 }); q.line('bass', 'E1:4! G1:4! A1:4! E1:4!'); q.line('lead', 'B4:2! D5:2 E5:4b G5:4 E5:4v', { vel: 0.85 }); q.drums('kit', { K: 'x...x...x...X...', S: '..xx..xx..xx....', C: 'x...........X...' }); }, 2.4);
s.sting('over', 10, q => { q.strum('wall', 'G5:2 F5:2 E5:6', 'D-D-D-----', { vel: 0.8 }); q.strum('wall2', 'G5:2 F5:2 E5:6', 'D-D-D-----', { vel: 0.8 }); q.line('bass', 'G1:2! F1:2 E1:6!f'); q.drums('kit', { K: 'x.x.X.....', S: 'x.x.X.....', C: '....X.....' }); }, 2.2);
s.sting('up', 6, q => { q.strum('chop', 'E9:6', 'x.xU--', { vel: 0.8 }); q.line('lead', "B4:1' D5:1' E5:4bv", { vel: 0.8 }); q.drums('kit', { S: 'o.xX..', C: '...x..' }); }, 1.2);
export default s;
