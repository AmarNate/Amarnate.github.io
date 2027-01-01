"use strict";
/* The Scribe · beat.js: the beat finds itself, so nobody has to set a tempo */

/* =========================== THE BEAT (α1.5) ============================
   He plays; the Scribe works out how fast. The first layer with a clear beat in it leads the project: its tempo becomes
   the project's. Every take after that is played along to the layers before it, so it is already in time; it is only put on
   the bar it belongs to, and if all of it came in a hair late (slow fingers, headphones) the whole take moves that hair.
   Nothing is pulled onto a grid: the feel stays his. Touching the tempo by hand in Settings turns this off for the project. */
let beat = { auto: true, by: null };
/* nobody has found the beat yet, so there is nothing to click or count to */
const beatUnknown = () => beat.auto && !beat.by;
/* how well a row of hits sits on a pulse of g milliseconds, whatever its first moment: 1 = all of them on it */
function pulseFit(on, g) {
  let c = 0,
    s = 0;
  on.forEach((t) => {
    c += Math.cos((2 * Math.PI * t) / g);
    s += Math.sin((2 * Math.PI * t) / g);
  });
  return { r: Math.hypot(c, s) / on.length, late: (Math.atan2(s, c) / (2 * Math.PI)) * g };
}
/* how well one tempo carries these hits: in halves and quarters of a beat, or in thirds (a shuffle), which has to be
   clearly better to win. the weights were tried on nine rhythms, eight tempos and two hundred rows of chance */
function beatCarries(on, b) {
  const q = 60000 / b,
    whole = pulseFit(on, q).r,
    even = 0.3 * pulseFit(on, q / 2).r + 0.3 * whole + 0.4 * pulseFit(on, q / 4).r,
    thirds = 0.6 * pulseFit(on, q / 3).r + 0.4 * whole - 0.1;
  return Math.max(even, thirds);
}
/* a tempo from the middle wins when two carry it equally well */
const beatScore = (on, b) => beatCarries(on, b) - 0.16 * Math.abs(Math.log2(b / 112));
/* reads the tempo out of a row of hits. sure = it can be trusted to lead */
function findBeat(hits) {
  const on = [...new Set(hits.map((t) => Math.round(t)))].sort((a, b) => a - b);
  if (on.length < 4 || on[on.length - 1] - on[0] < 900) return null;
  const zero = on[0],
    rel = on.map((t) => t - zero);
  let best = null;
  const look = (from, to, step) => {
    for (let b = from; b <= to; b += step) {
      const s = beatScore(rel, b);
      if (!best || s > best.s) best = { s, b };
    }
  };
  look(58, 184, 0.25);
  look(best.b - 0.5, best.b + 0.5, 0.02);
  const fit = beatCarries(rel, best.b);
  return { bpm: Math.round(best.b * 10) / 10, sure: fit > 0.64 && on.length >= 5, fit };
}
/* where a layer's notes begin, inside its trim or not */
const hitsOf = (l) => l.ev.map((e) => e.start);
/* this layer leads from now on */
function leadWith(l, found) {
  beat = { auto: true, by: l.id };
  setBpm(found.bpm, true);
}
/* how many bars a fresh take is, so it can go round with the others: whole bars, and a number that fits theirs */
function barsOfTake(l) {
  const bar = barMs(),
    last = Math.max(...hitsOf(l)),
    len = l.inst === "sing" ? layLen(l) + l.trimIn : rawLen(l);
  let n = Math.max(1, Math.ceil((last - l.trimIn + 1) / bar - 0.03), Math.round((len - l.trimIn) / bar));
  const other = layers.filter((x) => x !== l && x.ev.length && x.loop).map(loopBars);
  if (other.length) {
    const most = Math.max(...other);
    while (n < most && most % n) n++;
    if (n > most && n % most) n = Math.ceil(n / most) * most;
  } else if (n === 3) n = 4;
  return n;
}
/* how long this layer's round is, settled. it is kept in ms, so at another tempo it is counted again in those bars, and nothing
   that was played is stretched */
function settleRound(l) {
  l.round = Math.round(barsOfTake(l) * barMs());
}
/* a voice ends where the last sound in it ends, words and breath included; the silence after it is cut, and "cut after" brings it back */
function endOfVoice(l) {
  if (l.inst !== "sing" || !voxHere(l)) return;
  const end = soundEnds(VOX[l.aud.k]);
  if (voxMs(l) - end > 250) l.trimOut = Math.max(Math.round(end), l.trimIn + 40);
}
/* all of a take came in late, or early, by the same hair: the whole take moves back by it */
function takeLag(l) {
  const on = hitsOf(l);
  if (on.length < 4) return 0;
  const g = barMs() / 16,
    off = on.map((t) => t - Math.round(t / g) * g).sort((a, b) => a - b),
    mid = off[off.length >> 1],
    spread = off.map((x) => Math.abs(x - mid)).sort((a, b) => a - b)[off.length >> 1];
  return Math.abs(mid) >= 12 && Math.abs(mid) <= g * 0.42 && spread < 22 ? Math.round(mid) : 0;
}
/* a take has just ended. heard = other layers were playing while it was made, over = it was sung over the song */
function settleTake(l, heard, over) {
  if (!l || !l.ev.length) return "";
  if (!heard) {
    /* a word can begin with air before its note (sss, hhh), so a voice keeps a blink of what came before */
    const first = Math.max(0, firstAttack(l) - (l.inst === "sing" ? 130 : 0));
    l.trimIn = first > 80 ? Math.round(first) : 0;
  }
  const alone = !layers.some((x) => x !== l && x.ev.length);
  let told = "";
  if (beat.auto && (beatUnknown() || (beat.by === l.id && alone))) {
    const f = findBeat(hitsOf(l));
    if (f && f.sure) {
      leadWith(l, f);
      told = "layer saved \u00b7 I have your beat";
    }
  }
  if (beatUnknown()) {
    if (heard) l.trimIn = 0;
    return told;
  }
  if (heard) {
    const lag = l.inst === "sing" ? 0 : takeLag(l);
    if (lag)
      l.ev.forEach((e) => {
        e.start = Math.max(0, e.start - lag);
      });
    /* it starts where the round started that he came in on, not on its own first note: a bass that waits for the third
       beat still waits for it */
    const round = over ? barMs() : guideRound(l),
      early = l.inst === "sing" ? 90 : barMs() / 10;
    l.trimIn = Math.round(Math.max(0, Math.floor((firstAttack(l) + early) / round)) * round);
  }
  l.trimOut = null;
  endOfVoice(l);
  settleRound(l);
  return told;
}
/* the leading layer is gone, or empty: the next one with a clear beat takes over, and nothing else moves */
function beatAfterLoss() {
  if (
    !beat.by ||
    beat.by === "hand" ||
    (beat.by === "set" && layers.some((l) => l.ev.length)) ||
    layers.some((l) => l.id === beat.by && l.ev.length)
  )
    return;
  const next = layers.find((l) => l.ev.length);
  beat.by = next ? next.id : null;
}
/* the tempo was set by hand: the Scribe keeps its hands off it from here on */
function beatByHand() {
  beat = { auto: false, by: "hand" };
}
/* who is keeping the time, in words */
function beatSays() {
  if (!beat.auto) return "You set it by hand. It stays there until you tell me to find it by myself.";
  if (!beat.by) return "I find it by myself, from the first thing you play that has a beat in it.";
  const l = layOf(beat.by);
  return l ? "Found by itself, in " + laneName(l) + "." : "It stays as this sketch was made.";
}
/* back to finding it by itself: reads it out of the layer that leads, or the first clear one */
function beatByItself() {
  beat = { auto: true, by: null };
  const lead = [...layers].sort((a, b) => (b.inst === "drums") - (a.inst === "drums"));
  for (const l of lead) {
    const f = l.ev.length && findBeat(hitsOf(l));
    if (f && f.sure) {
      leadWith(l, f);
      return true;
    }
  }
  if (layers.some((l) => l.ev.length)) beat.by = layers.find((l) => l.ev.length).id;
  return false;
}

/* the last line, so a file cut short never says it */
window.SCRIBE_FILES.arrived("beat", "1.5");
