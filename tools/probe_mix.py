"""Which setting still does something when another one is on. Every pair is played into a file by the app's
   own voices and compared: X on top of Y against Y alone. Close to nothing = Y wipes X out.
   python3 tools/probe_mix.py      (a stand-in tone is used when the recordings can't be downloaded)"""
import pathlib, sys, json, functools, threading, http.server
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parent.parent
H = functools.partial(http.server.SimpleHTTPRequestHandler, directory=str(ROOT)); H.log_message = lambda *a: None
srv = http.server.ThreadingHTTPServer(("127.0.0.1", 8131), H); threading.Thread(target=srv.serve_forever, daemon=True).start()
JS = r"""async () => {
  const S = { Bite: {bite:1}, Fade:{fade:.7}, 'Auto-tune':{tune:.9}, Length:{len:1}, Tail:{tail:.9}, Room:{room:.8}, Echo:{echo:.8}, Double:{dbl:.8}, Swirl:{swirl:.8},
    Darken:{dark:.7}, Grit:{grit:.8}, Breath:{breath:.9}, Drift:{warp:.8}, Digital:{chrome:.8}, Harmonies:{harm:.8}, Pulse:{pulse:.8} };
  const F = { vibrato:{v:.6,vr:.5}, swell:{s:.6}, fade:{f:.6}, bend:{b:.8}, trill:{t:1}, roll:{r:1}, wub:{w:.8}, wah:{wa:.8}, stairs:{st:.6}, 'slide from':{sl:.8}, hiccup:{h:1}, choke:{c:.5}, 'one echo':{e:.6} };
  boot(); const live = { ctx, master, dry, revB, echoB, tailB };
  const play = async (sh, fx, pad) => { let s = 11; const mr = Math.random; Math.random = () => (s = s * 16807 % 2147483647) / 2147483647;
    const oc = new OfflineAudioContext(1, 44100 * 3, 44100); OFF = true; ctx = oc;
    try { buildGraph(1); const full = { ...DB.SHAPE0, ...sh };
      if (pad) drum(pad, full, 1, .02); else { const v = voice('aah', 60, full, Object.keys(fx).length ? fx : null, 1.2, 1, { d: 4, gap: 40 }, .02); releaseAt(v, 1.22); } }
    finally { OFF = false; ({ ctx, master, dry, revB, echoB, tailB } = live); Math.random = mr; }
    return (await oc.startRendering()).getChannelData(0); };
  const diff = (a, b) => { let d = 0, e = 0; for (let i = 0; i < a.length; i++) { d += (a[i]-b[i])**2; e += a[i]**2 + b[i]**2; } return e ? Math.sqrt(d / e) : 0; };
  const all = [...Object.entries(S).map(([n, v]) => ['slider ' + n, v, {}]), ...Object.entries(F).map(([n, v]) => ['touch ' + n, {}, v])];
  const base = await play({}, {}), alone = {}, one = {}, lost = [], weak = [];
  for (const [n, s, f] of all) { one[n] = await play(s, f); alone[n] = diff(base, one[n]); }
  for (const [x, sx, fx] of all) for (const [y, sy, fy] of all) { if (x === y) continue;
    const r = diff(one[y], await play({ ...sy, ...sx }, { ...fy, ...fx })) / (alone[x] || 1e-9);
    if (alone[x] > .02 && r < .03) lost.push([x, y]); else if (alone[x] > .02 && r < .25) weak.push([x, y, +r.toFixed(2)]); }
  const kick = await play({}, {}, 'kick'), drumDead = []; for (const n in S) if (diff(kick, await play(S[n], {}, 'kick')) < .005) drumDead.push(n);
  const st = STAMPS.slice(1), keys = {}; st.forEach(s => Object.keys(s.s).forEach(k => keys[k] = (keys[k] || 0) + 1));
  let pairs = 0, clash = 0, cn = 0; for (let i = 0; i < st.length; i++) for (let j = 0; j < st.length; j++) if (i !== j) { pairs++; const c = Object.keys(st[i].s).filter(k => k in st[j].s).length; cn += c / Object.keys(st[i].s).length; if (c) clash++; }
  return { pack: packState('aah'), alone, lost, weak, drumDead, stamps: st.length, keys, pairs, clash, share: cn / pairs };
}"""
with sync_playwright() as p:
    b = p.chromium.launch(channel="chrome"); page = b.new_page(); page.goto("http://127.0.0.1:8131/"); page.wait_for_timeout(800)
    r = page.evaluate(JS); b.close()
print("sound:", r["pack"]); print("on its own, does almost nothing:", [k for k, v in r["alone"].items() if v <= .02])
print("\nWIPED OUT (X does nothing once Y is on)"); [print("  ", x, "<-", y) for x, y in r["lost"]]
print("\nMOSTLY GONE (under a quarter left)"); [print("  ", x, "<-", y, z) for x, y, z in r["weak"]]
print("\nsliders that do nothing on a drum pad:", r["drumDead"]); print("\nstamps:", r["stamps"], "| how many set each slider:", r["keys"])
print(f"stacking any two: {r['clash']} of {r['pairs']} orders overwrite something; on average {r['share']:.0%} of the first stamp is replaced")
