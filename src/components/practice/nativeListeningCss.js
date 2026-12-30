// The real-test look of the old Listening pages, kept for the site's own Listening screen (2026-12-19).
// Every rule is scoped to .nl so nothing leaks into the rest of the site.
export const LISTENING_CSS = `
.nl{--red:#c8102e;--ink:#1a1a1a;--line:#c9c9c9;--soft:#f1f1ef;--ok:#1b7a3a;--bad:#b3261e;--accent:#1f5fbf;
  height:100%;display:flex;flex-direction:column;background:#fff;color:var(--ink);font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:1.4}
.nl *{box-sizing:border-box}
.nl{color-scheme:light}
.nl h1,.nl h2,.nl h3,.nl h4{font-family:inherit;color:var(--ink);letter-spacing:normal}
.nl input,.nl button,.nl select,.nl textarea{font-family:inherit;color:var(--ink)}
.nl input[type=checkbox],.nl input[type=radio]{accent-color:var(--accent);background-color:#fff !important}
.nl input.gap{background-color:#fff !important;color:var(--ink) !important;border-color:#777 !important}
.nl input.gap::placeholder{color:#111 !important;opacity:1}
.nl input.gap:disabled{background-color:#f6f6f6 !important;-webkit-text-fill-color:var(--ink);opacity:1}
.nl-hidden{display:none}
.nl-audio{display:flex;align-items:center;gap:12px;flex-wrap:wrap;padding:10px 16px;border-bottom:1px solid var(--line);background:#fff}
.nl-audio-ic{font-size:22px}
.nl-audio-txt{flex:1;min-width:160px;font-size:13px;line-height:1.25;color:#555}
.nl-audio-txt b{display:block;font-size:14px;color:var(--ink)}
.nl .nl-play{background:#000;color:#fff;border:0;border-radius:14px;padding:10px 20px;font-size:15px;font-weight:700;cursor:pointer}
.nl-audio-el{width:100%;max-width:420px;height:36px}
.nl-main{flex:1;min-height:0;overflow-y:auto;padding:16px 16px 40px}
.nl-main>*{max-width:960px;margin-left:auto;margin-right:auto}
.nl .banner{background:var(--soft);border:1px solid var(--line);border-radius:4px;padding:12px 14px;margin-bottom:18px}
.nl .banner b{display:block}
.nl h3{margin:22px 0 4px;font-size:15px}
.nl .instr{margin:0 0 10px}
.nl .ptitle{font-weight:700;font-size:17px;margin:10px 0}
.nl .notes{border:1px solid #444;padding:8px 12px;margin:8px 0}
.nl .notes .h{font-weight:700;margin:12px 0 4px}
.nl .notes .t{margin:6px 0}
.nl .notes .b{margin:6px 0 6px 18px;position:relative}.nl .notes .b:before{content:"•";position:absolute;left:-14px}
.nl .notes .s{margin:6px 0 6px 38px;position:relative}.nl .notes .s:before{content:"–";position:absolute;left:-14px}
.nl .notes .gp{height:8px}
.nl input.gap{width:140px;height:28px;border:1px solid #777;border-radius:3px;padding:0 6px;text-align:center;font-weight:700;font-size:14px;margin:0 4px;vertical-align:middle;background:#fff;color:var(--ink)}
.nl input.gap::placeholder{color:#111;opacity:1}
.nl input.gap:focus{outline:2px solid var(--accent)}
.nl input.gap:disabled{background:#f6f6f6;color:var(--ink);-webkit-text-fill-color:var(--ink);opacity:1}
.nl input.gap.short{width:64px}
.nl .gw{white-space:nowrap}
.nl .q{margin:16px 0}.nl .q .n{display:inline-block;min-width:22px;font-weight:700;border:1px solid transparent;padding:0 3px}
.nl .q.cur .n{border-color:var(--accent)}
.nl .opt{display:flex;align-items:center;gap:8px;margin:7px 0 7px 22px;cursor:pointer}
.nl .opt input{width:16px;height:16px;flex:none}
.nl .zone{display:inline-flex;align-items:center;justify-content:center;min-width:150px;height:30px;border:1.5px dashed #555;border-radius:4px;font-weight:700;padding:0 8px;margin:0 6px;vertical-align:middle;background:#fff;cursor:pointer}
.nl .zone.filled{border-style:solid;background:#f7fbff}
.nl .zone.over{background:#e6f0ff}
.nl .zone.letter{min-width:56px}
.nl .bank{display:flex;flex-wrap:wrap;gap:8px;margin:10px 0 14px}
.nl .chip{border:1px solid #666;border-radius:4px;padding:5px 10px;background:#fff;cursor:grab;user-select:none;font-size:14px}
.nl .chip.sel{outline:2px solid var(--accent);background:#eaf1ff}
.nl .chip.letter b{margin-right:6px}
.nl .drow{margin:12px 0;display:flex;align-items:center;flex-wrap:wrap;gap:4px}
.nl .drow .lab{min-width:170px}
.nl .lines .drow{margin:8px 0}
.nl .mapwrap{display:flex;flex-wrap:wrap;gap:24px;align-items:flex-start}
.nl .mapwrap img{max-width:520px;width:100%;border:1px solid var(--line)}
.nl .helpline{font-size:12px;color:#666;margin:2px 0 8px}
.nl .side{display:flex;flex-wrap:wrap;gap:24px;align-items:flex-start;margin:8px 0}.nl .side>div{flex:1 1 260px;min-width:0}
.nl img.pic{max-width:100%;width:520px;border:1px solid var(--line)}
.nl table.tb{border-collapse:collapse;margin:10px 0;width:100%}
.nl table.tb td,.nl table.tb th{border:1px solid #777;padding:6px 8px;vertical-align:top;text-align:left}
.nl table.tb th{background:#f3f3f1}
.nl table.form{max-width:760px}
.nl table.opt{width:auto;min-width:320px}
.nl .flow{max-width:560px;margin:8px 0}.nl .flow .fb{border:1px solid #444;padding:7px 9px;text-align:center}.nl .arr{text-align:center;line-height:1.1}
.nl .cb{margin:3px 0 3px 12px;position:relative}.nl .cb:before{content:"•";position:absolute;left:-11px}
.nl p.b{font-weight:700}.nl p.c{text-align:center}.nl p.i{font-style:italic}.nl p.sub{font-weight:700}.nl p.bh{font-weight:700;text-align:center}
.nl .ptitle.c{text-align:center}
.nl .nt{font-weight:700;text-align:center;margin-bottom:6px}
.nl .bl{letter-spacing:1px}
.nl .nl-fb{display:inline-block;margin-left:8px;font-size:13px;font-weight:700}
.nl .nl-fb.ok{color:var(--ok)}.nl .nl-fb.no{color:var(--bad)}
.nl-bar{flex:none;height:52px;background:#fff;border-top:1px solid var(--line);display:flex;align-items:stretch}
.nl-bar .pt{flex:1;display:flex;align-items:center;justify-content:center;gap:8px;cursor:pointer;font-size:14px;color:#444;padding:0 6px;border-right:1px solid #eee;min-width:0}
.nl-bar .pt.act{flex:3;color:#000;font-weight:700;justify-content:flex-start;padding-left:14px}
.nl-bar .pt .nums{display:none;gap:4px;flex-wrap:nowrap;font-weight:400;overflow-x:auto}
.nl-bar .pt.act .nums{display:flex}
.nl-bar .pt .cnt{font-weight:400;font-size:12px}.nl-bar .pt.act .cnt{display:none}
.nl-bar .nb{min-width:24px;height:26px;display:flex;align-items:center;justify-content:center;font-size:13px;border:1px solid transparent;border-radius:3px;cursor:pointer;position:relative;background:none;padding:0 2px;color:inherit;font-family:inherit}
.nl-bar .nb.done{font-weight:700;background:#e9f0fb}
.nl-bar .nb.cur{border-color:var(--accent)}
.nl-bar .nb.flag:after{content:"";position:absolute;top:-2px;right:-2px;width:8px;height:8px;background:var(--red);border-radius:50%}
.nl .nl-old{outline:2px solid #c0392b;outline-offset:4px;border-radius:8px}.nl-bar .nb.old{border-color:#c0392b;color:#c0392b}
.nl-bar .nb.ok{background:#dff3e5;color:var(--ok)}.nl-bar .nb.no{background:#fbe2e0;color:var(--bad)}
@media(max-width:640px){.nl-bar .pt.act{flex:5}.nl-bar .pt:not(.act) .cnt{display:none}.nl input.gap{width:110px}.nl .zone{min-width:110px}.nl .drow .lab{min-width:0}}
`
