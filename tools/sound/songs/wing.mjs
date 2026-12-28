// "Long Way Down": wide and slow-blooming, in six-eight. Echoing guitars that turn into a wall, strings, a horn, big toms.
import { Song } from '../band.mjs'; import { guitar, bassRig, drums, bus, HALL } from '../rig.mjs'; import { eq } from '../dsp.mjs';
const s = new Song('wing', { bpm: 99, bar: 12, seed: 71, loud: -16.2, tail: 2.4, kbps: 84, buses: { hall: bus.hall, plate: bus.plate, echo: bus.echo(0.4545, 0.48, 3200) }, form: ['a1', 'a2', 'b1', 'c1', 'br', 'calm', 'a3', 'b2', 'c1'],
  chords: { D: 'xx0232', 'A/C#': 'x4222x', Bm: 'x24232', G: '320033', 'D/F#': '2x0232', Em: '022033', A: 'x02220', Asus: 'x02230', D5: 'x577xx', A5: '577xxx', B5: '799xxx', G5: '355xxx', E5: '022xxx', F5s: '244xxx' } });
s.track('kit', { kit: 'rust', level: 0.5, tuning: -0.5, feel: { late: 6, loose: 6 }, parts: { K: 2, S: 1, H: -6, L: -5, O: -5, C: -3, D: -4, P: -7, 1: 2, 2: 2, 3: 3 }, chain: drums({ smash: -7, live: -11, drive: 1.4, e: [['pk', 420, 1, -3]] }), send: { hall: -17 } });
s.track('bass', { inst: 'bass', level: -1, feel: { late: 5, loose: 6 }, chain: bassRig({ drive: 0.45, grit: -6 }) });
s.track('far', { inst: 'gretsch', level: -3, pan: -0.4, detune: 0.02, feel: { late: 2, loose: 6, uneven: 0.05 }, chain: guitar('clean', { drive: 0.14, bright: 2 }), send: { echo: -4, hall: -14, plate: -16 } });
s.track('wallL', { inst: 'gretsch', level: -5, pan: -0.8, rake: 0.012, touch: 0.04, feel: { late: 4, loose: 10 }, chain: guitar('crunch', { drive: 0.6, bright: -1 }), send: { hall: -14 } });
s.track('wallR', { inst: 'hofner', level: -5, pan: 0.8, rake: 0.013, touch: 0.04, detune: 0.05, feel: { late: 8, loose: 12 }, chain: guitar('crunch', { drive: 0.5, mid: 2, bright: 0 }), send: { hall: -14 } });
s.track('str', { inst: 'violins', level: -1.5, pan: -0.15, glide: 0.09, vib: 0, feel: { late: 0, loose: 14 }, chain: ch => eq(ch, [['hp', 160], ['pk', 3000, 1, -2], ['hs', 7000, 0.7, -2]]), send: { hall: -8 } });
s.track('vc', { inst: 'cellos', level: -4, pan: 0.3, glide: 0.09, vib: 0, feel: { late: 2, loose: 14 }, chain: ch => eq(ch, [['hp', 60], ['pk', 260, 1, -2]]), send: { hall: -9 } });
s.track('horn', { inst: 'horn', level: -5, pan: 0.15, glide: 0.07, vib: 0, feel: { late: 6, loose: 12 }, chain: ch => eq(ch, [['hp', 80], ['pk', 1200, 1, 2]]), send: { hall: -7 } });
s.track('keys', { inst: 'piano', level: -4, pan: 0.1, spread: 0.005, feel: { late: 3, loose: 8 }, chain: ch => eq(ch, [['hp', 70], ['hs', 3500, 0.7, 3]]), send: { hall: -11 } });
const T1 = 'A4:8 D5:4l | C#5:6 A4:6l | B4:8 D5:4l | G4:12 | A4:8 F#5:4l | E5:6 D5:6l | B4:8 E5:4l | C#5:12 |', T2 = 'F#5:8! E5:2l D5:2l | E5:8 C#5:4l | D5:8 F#5:4l | B5:12 | A5:8! G5:2l F#5:2l | E5:6 F#5:6l | G5:8 E5:4l | A5:12 |';
const CA = 'D A/C# Bm G D/F# Bm Em A', CC = 'G A Bm G D/F# Bm Em A', roots = (l, p) => l.split(' ').map(n => p.replaceAll('R', { D: 'D2', 'A/C#': 'C#2', Bm: 'B1', G: 'G1', 'D/F#': 'F#1', Em: 'E1', A: 'A1' }[n])).join(' | ') + ' |';
s.sec('a1', 8, 1, q => {   // the guitar draws the sky
  q.pick('far', CA, '4.2.1.3.2.1.' + '4.1.2.3.1.2.', { vel: 0.64 }); q.line('bass', roots(CA, 'R:12'), { vel: 0.62 }); q.line('str', T1, { vel: 0.5 }); q.line('keys', 'D5:12 | E5:12 | F#5:12 | D5:12 | A5:12 | F#5:12 | G5:12 | E5:12 |', { vel: 0.5 });
  q.drums('kit', { K: 'x.....x.....', X: '......x.....', L: 'x.-.-.x.-.-.' }, { vel: -0.03, bars: { 1: { K: 'x.....x.....', C: 'x...........', L: '..-.-.x.-.-.' }, 8: { K: 'x.....x.....', 3: '......x.x.xX', L: 'x.-.-.......' } } });
});
s.sec('a2', 8, 2, q => {
  q.pick('far', CA, '4.2.1.3.2.1.' + '4.1.2.3.1.2.', { vel: 0.66 }); q.line('horn', 'F#3:12 | E3:12 | D3:8 F#3:4l | G3:12 | A3:12 | B3:6 A3:6l | G3:12 | E3:6 A3:6l |', { vel: 0.6 }); q.line('str', T1.replace('G4:12', 'G4:6 B4:6l').replace('C#5:12', 'E5:12'), { vel: 0.64 }); q.line('vc', 'D3:12 | C#3:12 | B2:12 | G2:12 | F#2:12 | B2:12 | E3:12 | A2:12 |', { vel: 0.58 });
  q.line('bass', roots(CA, 'R:6 R:4 R:2'), { vel: 0.68 }); q.drums('kit', { K: 'x...x.......', S: '......x.....', H: 'x.-.-.x.-.-.' }, { bars: { 1: { K: 'x...x.......', S: '......x.....', C: 'X...........', H: '..-.-.x.-.-.' }, 4: { K: 'x...x.....x.', S: '......x...oo', H: 'x.-.-.x.-.-.' }, 8: { K: 'x...x.x.....', S: '......x.xxxX', 3: '........x.x.' } } });
});
s.sec('b1', 8, 3, q => {   // the canopy of the thing
  q.strum('wallL', 'G5 A5 B5 G5 D5 B5 E5 A5', 'D-----D---D-', { vel: 0.78 }); q.strum('wallR', 'G5 A5 B5 G5 D5 B5 E5 A5', 'D---D-D---DD', { vel: 0.76 }); q.pick('far', CC, '1.2.3.1.2.3.', { vel: 0.66 }); q.line('str', T2, { vel: 0.8 }); q.line('horn', 'B3:12! | A3:12 | F#3:12 | G3:6 D4:6l | D4:12! | B3:12 | G3:12 | C#4:12 |', { vel: 0.72 });
  q.line('bass', roots(CC, 'R:4! R:2 R:4 R:2'), { vel: 0.78 }); q.line('keys', "D5+B5:6! D5+B5:6 | C#5+A5:6 C#5+A5:6 | D5+F#5:6 D5+F#5:6 | D5+B5:6 D5+B5:6 | D5+A5:6! D5+A5:6 | D5+F#5:6 D5+F#5:6 | E5+G5:6 E5+G5:6 | C#5+A5:6 C#5+A5:6 |", { vel: 0.6 });
  q.drums('kit', { K: 'x...x.....x.', S: '......X.....', O: 'x.....x.....' }, { bars: { 1: { K: 'x...x.....x.', S: '......X.....', C: 'X...........', O: '......x.....' }, 5: { K: 'x...x.....x.', S: '......X.....', C: 'X...........', O: '......x.....' }, 4: { K: 'x...x.....x.', S: '......X..xXX', O: 'x...........' }, 8: { K: 'x.....x.....', S: 'X.xxX.......', 1: '......xxX...', 3: '.........xXX' } } });
});
s.sec('c1', 8, 3, q => {   // over the ridge: up a fourth, everything open
  const c = 'G D/F# Em A Bm G Em A'; q.strum('wallL', 'G5 F5s E5 A5 B5 G5 E5 A5', 'D-----D-D-D-', { vel: 0.8 }); q.strum('wallR', 'G5 F5s E5 A5 B5 G5 E5 A5', 'D---D-D---D-', { vel: 0.78 });
  q.line('str', 'B5:6! A5:6l | A5:4 F#5:8l | G5:6 B5:6l | A5:8 E5:4l | F#5:6! A5:6l | B5:4 D5:8l | G5:4 F#5:4l E5:4l | E5:6 C#5:6l |', { vel: 0.84 }); q.line('horn', "D4:4! B3:2 G3:6 | A3:4! F#3:2 D3:6 | B3:4 G3:2 E3:6 | C#4:12 | D4:4! B3:2 F#3:6 | B3:4 G3:2 D3:6 | G3:6 B3:6l | A3:12 |", { vel: 0.78 }); q.line('vc', 'G2:12! | F#2:12 | E3:12 | A2:12 | B2:12! | G2:12 | E3:12 | A2:6 C#3:6l |', { vel: 0.74 });
  q.pick('far', c, '1.2.3.1.2.3.', { vel: 0.68 }); q.line('bass', roots(c, 'R:4! R:2 R:2 R:2 R:2'), { vel: 0.8 }); q.drums('kit', { K: 'x...x.x...x.', S: '......X.....', 3: 'x.x.x.......', D: 'x.x.x.x.x.x.' }, { bars: { 1: { K: 'x...x.x...x.', S: '......X.....', C: 'X...........', 3: '..x.x.......', D: '......x.x.x.' }, 5: { K: 'x...x.x...x.', S: '......X.....', C: 'X...........', 3: '..x.x.......', D: '......x.x.x.' }, 8: { K: 'x.....x.....', 1: 'XxX.........', 2: '...XxX......', 3: '......XxXXXX', S: 'x.....x.x.x.' } } });
});
s.sec('br', 8, 2, q => {   // thin air
  q.pick('far', 'Bm G D A Bm G Em Asus', '4.3.2.1.2.3.', { vel: 0.6 }); q.line('horn', 'F#3:8! D3:4l | G3:8 B3:4l | A3:12 | E3:12 | F#3:8! B3:4l | D4:8 B3:4l | G3:12 | A3:12 |', { vel: 0.7 }); q.line('bass', 'B1:12 | G1:12 | D2:12 | A1:12 | B1:6 B1:6 | G1:6 G1:6 | E1:4 E1:4 E1:4 | A1:2 A1:2 A1:2 A1:2 A1:2 A1:2 |', { vel: 0.68 });
  q.line('str', '.:12 | .:12 | .:12 | .:12 | D5:12 | D5:12 | E5:12 | D5:12 |', { vel: 0.56 }); q.drums('kit', { 3: 'x...x.x.....', K: 'x.....x.....' }, { bars: { 5: { 3: 'x.x.x.x.x...', K: 'x.....x.....', 1: '..........x.' }, 6: { 3: 'x.x.x.x.x...', K: 'x.....x.....', 1: '..........x.' }, 7: { 3: 'x.x.x.x.x.x.', 1: '.x.x.x.x.x.x', K: 'x.....x.....' }, 8: { S: 'ooooooxxxxXX', 3: 'x.x.x.x.x.X.', K: 'x...x...x...' } } });
});
s.sec('a3', 8, 2, q => {
  q.pick('far', CA, '4.2.1.3.2.1.' + '4.1.2.3.1.2.', { vel: 0.68 }); q.line('keys', "F#5:4! E5:2 D5:6 | C#5:4 A4:2 E5:6 | D5:4! F#5:2 B4:6 | D5:4 B4:2 G4:6 | F#5:4! A5:2 D5:6 | D5:4 E5:2 F#5:6 | G5:4! E5:2 B4:6 | E5:4 C#5:2 A4:6 |", { vel: 0.66, gate: 1.4 }); q.line('vc', 'D3:12 | C#3:12 | B2:12 | G2:12 | F#2:12 | B2:12 | E3:12 | A2:12 |', { vel: 0.6 }); q.line('str', '.:12 | .:12 | D5:12 | D5:6 B4:6l | A4:12 | F#4:12 | G4:12 | A4:12 |', { vel: 0.55 });
  q.line('bass', roots(CA, 'R:6 R:4 R:2'), { vel: 0.7 }); q.drums('kit', { K: 'x...x.....x.', S: '......x.....', D: 'x.x.x.x.x.x.' }, { bars: { 1: { K: 'x...x.....x.', S: '......x.....', C: 'x...........', D: '..x.x.x.x.x.' }, 8: { K: 'x.....x.....', S: '......xxxxXX', D: 'x.x.x.......' } } });
});
s.sec('b2', 8, 3, q => {
  q.strum('wallL', 'G5 A5 B5 G5 D5 B5 E5 A5', 'D---D-D---D-', { vel: 0.82 }); q.strum('wallR', 'G5 A5 B5 G5 D5 B5 E5 A5', 'D-----D-D-DD', { vel: 0.8 }); q.line('str', 'F#5+D6:8! E5:2l D5:2l | E5+C#6:8 C#5:4l | D5+B5:8 F#5:4l | B5+G6:12 | A5+F#6:8! G5:2l F#5:2l | E5+B5:6 F#5+D6:6 | G5+B5:8 E5:4l | A5+E6:12 |', { vel: 0.82 });
  q.line('horn', 'D4:12! | C#4:12 | B3:6 F#3:6l | G3:6 D4:6l | D4:6! A3:6l | B3:12 | G3:6 B3:6l | C#4:12 |', { vel: 0.78 }); q.line('vc', 'G2:12! | A2:12 | B2:12 | G2:12 | F#2:12! | B2:12 | E3:12 | A2:12 |', { vel: 0.74 }); q.line('bass', roots(CC, 'R:4! R:2 R:2 R:2 R:2'), { vel: 0.82 });
  q.drums('kit', { K: 'x...x.x...x.', S: '......X...o.', O: 'x..x..x..x..' }, { bars: { 1: { K: 'x...x.x...x.', S: '......X...o.', C: 'X...........', O: '...x..x..x..' }, 5: { K: 'x...x.x...x.', S: '......X...o.', C: 'X...........', O: '...x..x..x..' }, 8: { K: 'x...x...x...', S: 'X..X..XxXXXX', C: 'x...........' } } });
});
s.calm(8, q => {
  q.pick('far', 'D Bm G A D Bm Em A', '4.3.2.1.2.3.', { vel: 0.5 }); q.line('str', '.:12 | F#4:12 | G4:8 B4:4l | A4:12 | .:12 | D5:12 | B4:8 G4:4l | A4:12 |', { vel: 0.44 }); q.line('keys', 'A4:12 | F#4:12 | D5:12 | C#5:12 | F#5:12 | D5:12 | G4:12 | E5:12 |', { vel: 0.42, gate: 1.3 }); q.line('bass', 'D2:12 | B1:12 | G1:12 | A1:12 | D2:12 | B1:12 | E1:12 | A1:12 |', { vel: 0.44 });
});
s.track('hot', { kit: 'perc', level: 0, feel: { late: 2, loose: 6 }, parts: { M: 2, s: -4 }, send: { hall: -15 } }); s.heat(4, q => q.drums('hot', { t: 'x.-.-.X.-.-.', s: 'xoxoxoxoxoxo', M: 'x.....-...x.' }, { bars: { 4: { t: 'x.-.-.X.-xxx', s: 'xoxoxoxoxoxo', M: 'x.....x.x.x.' } } }));
s.sting('win', 24, q => { q.strum('wallL', 'G5:6 A5:6 D5:12', 'D---D-D---D-D-----------', { vel: 0.84 }); q.strum('wallR', 'G5:6 A5:6 D5:12', 'D---D-D---D-D-----------', { vel: 0.84 }); q.line('str', 'B4:6! C#5:6l D5+A5:12v', { vel: 0.84 }); q.line('horn', 'G3:6! A3:6l D4:12', { vel: 0.8 }); q.line('bass', 'G1:6! A1:6 D2:12!', { vel: 0.8 }); q.drums('kit', { K: 'x.....x.....X...........', S: '........xxXX............', C: 'x...........X...........' }); }, 3);
s.sting('over', 12, q => { q.line('str', 'D5:4 C#5:2l B4:6l', { vel: 0.62 }); q.line('horn', 'F#3:4 E3:2l D3:6l', { vel: 0.62 }); q.line('bass', 'G1:6 B1:6', { vel: 0.66 }); q.strum('wallL', 'G5:6 B5:6', 'D-----D-----', { vel: 0.6 }); q.drums('kit', { K: 'x.....x.....', 3: 'x...xxx.....', C: '......x.....' }); }, 3);
s.sting('up', 6, q => { q.pick('far', 'D', '3.2.1.', { vel: 0.74 }); q.line('str', 'A5:6', { vel: 0.62 }); q.drums('kit', { 3: 'x.x...', C: '....x.' }); }, 2);
export default s;
