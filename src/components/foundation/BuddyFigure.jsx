/*
 * FOUNDATION: the dressable buddy for the Buddy corner and the lesson map (29 Dec 2026, Command 8c).
 * Drawn from design_editable/student/Buddy_Shop.dc.html: body width follows how well fed the buddy is
 * (thin and tired when hungry, fuller and glowing when well fed), clothes are layers by slot.
 * pet: 'luna' | 'rex'; fed: 0..100; worn: { head: 'bow', ... }; eating, shine: booleans.
 */
const CSS = `
.bf-eye{transform-box:fill-box;transform-origin:center;animation:bf-blink 5s infinite}
.bf-spk{transform-box:fill-box;transform-origin:center;animation:bf-tw 2.4s ease-in-out infinite}
@keyframes bf-blink{0%,93%,100%{transform:none}96%{transform:scaleY(.08)}}
@keyframes bf-tw{50%{transform:scale(1.8);opacity:.3}}
@media (prefers-reduced-motion: reduce){.bf-eye,.bf-spk{animation:none!important}}
`

const Flower = ({ x, y, fill, stroke }) => (
  <g transform={`translate(${x},${y})`}>
    {[[-6, 0], [6, 0], [0, -6], [0, 6]].map(([cx, cy], i) => <circle key={i} cx={cx} cy={cy} r="6" fill={fill} stroke={stroke} strokeWidth={stroke ? 1 : 0} />)}
    <circle r="4" fill="#ffd23f" />
  </g>
)

export default function BuddyFigure({ pet = 'luna', fed = 60, worn = {}, eating = false, shine = false, label, id = 'bf', className = '' }) {
  const isB = pet !== 'rex'
  const f = Math.max(0, Math.min(100, fed))
  const R = Math.round(50 + f * 0.44)
  const hx = Math.round(50 + f * 0.1)
  const on = new Set(Object.values(worn || {}))
  const glow = f >= 85 || shine
  const tired = f < 25
  const flat = f < 25 && !eating, smile = f >= 25 && f < 85 && !eating, big = f >= 85 && !eating
  const xe = 150 - (hx + 6), xr = 150 + (hx + 6)
  const ruffL = `M${xe + 6} 114 L${xe - 12} 126 L${xe + 2} 130 L${xe - 16} 144 L${xe + 4} 146 L${xe - 10} 160 L${xe + 18} 154Z`
  const ruffR = `M${xr - 6} 114 L${xr + 12} 126 L${xr - 2} 130 L${xr + 16} 144 L${xr - 4} 146 L${xr + 10} 160 L${xr - 18} 154Z`
  const f1 = Math.round(150 - R * 0.46), f2 = Math.round(150 + R * 0.46)
  const droop = Math.max(0, (60 - f) / 60)
  const tailX = 150 + Math.round(R * 0.78)
  const u = (n) => `url(#${id}-${n})`
  const furFill = isB ? u('furB') : u('furW')
  const line = isB ? '#d8cfe6' : '#5a6a85'
  const lidFill = isB ? '#f4eefb' : '#7d8fa8'
  const cheekLx = 150 - hx + 6, cheekRx = 150 + hx - 6
  const chestL = Math.round(150 - R * 0.55), chestR = Math.round(150 + R * 0.55)
  const armLx = 150 - R + 2, armRx = 150 + R - 2
  const wingLx = 150 - R - 22, wingRx = 150 + R + 22
  const capeD = `M${150 - R * 0.7} 176 Q${150 - R - 34} 250 ${150 - R - 12} 292 L${150 + R + 12} 292 Q${150 + R + 34} 250 ${150 + R * 0.7} 176Z`
  const dressD = `M${150 - R * 0.62} 194 Q150 204 ${150 + R * 0.62} 194 L${150 + R + 8} 268 Q150 292 ${150 - R - 8} 268Z`
  const jerseyD = `M${150 - R * 0.7} 190 Q150 204 ${150 + R * 0.7} 190 L${150 + R * 0.95} 268 Q150 280 ${150 - R * 0.95} 268Z`
  const beltX = Math.round(150 - R * 0.66), beltW = Math.round(R * 1.32)
  const foot = (x) => `M${x - 26} 284 Q${x - 26} 258 ${x} 258 Q${x + 26} 258 ${x + 26} 284Z`
  const shoe = (x) => `M${x - 26} 286 Q${x - 26} 262 ${x} 262 Q${x + 26} 262 ${x + 26} 286Z`

  return (
    <svg viewBox="0 0 300 300" className={className} role="img" aria-label={label || (isB ? 'Luna the bunny' : 'Rex the wolf')}>
      <style>{CSS}</style>
      <defs>
        <radialGradient id={`${id}-glowG`}><stop offset="0" stopColor="#fff3b0" stopOpacity=".55" /><stop offset="1" stopColor="#fff3b0" stopOpacity="0" /></radialGradient>
        <linearGradient id={`${id}-furB`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#ffffff" /><stop offset="1" stopColor="#eadff7" /></linearGradient>
        <linearGradient id={`${id}-furW`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#98abc5" /><stop offset="1" stopColor="#667a98" /></linearGradient>
        <linearGradient id={`${id}-bellyB`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#fff6fb" /><stop offset="1" stopColor="#f1e2ff" /></linearGradient>
        <linearGradient id={`${id}-chestW`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#f6f9fc" /><stop offset="1" stopColor="#d4dfec" /></linearGradient>
        <radialGradient id={`${id}-irisB`} cx=".4" cy=".35" r=".75"><stop offset="0" stopColor="#9a6a45" /><stop offset="1" stopColor="#2a160c" /></radialGradient>
        <linearGradient id={`${id}-rainbow`} x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#ff6b6b" /><stop offset=".2" stopColor="#ffb347" /><stop offset=".4" stopColor="#ffe14d" /><stop offset=".6" stopColor="#6cd47e" /><stop offset=".8" stopColor="#5ab0ff" /><stop offset="1" stopColor="#a77bff" /></linearGradient>
        <radialGradient id={`${id}-irisW`} cx=".4" cy=".35" r=".8"><stop offset="0" stopColor="#ffe08a" /><stop offset=".65" stopColor="#e09a1f" /><stop offset="1" stopColor="#8a5206" /></radialGradient>
      </defs>
      {glow && <circle cx="150" cy="190" r="140" fill={u('glowG')} />}
      <ellipse cx="150" cy="288" rx={R + 16} ry="9" fill="rgba(0,0,0,.28)" />
      {on.has('cape') && <path d={capeD} fill="#e0453f" />}
      {on.has('rainbowcape') && <path d={capeD} fill={u('rainbow')} stroke="#fff" strokeWidth="2" />}
      {on.has('wings') && (
        <>
          <ellipse cx={wingLx} cy="205" rx="36" ry="62" fill="rgba(200,232,255,.75)" stroke="#8fbfe6" strokeWidth="3" transform={`rotate(-28 ${wingLx} 205)`} />
          <ellipse cx={wingRx} cy="205" rx="36" ry="62" fill="rgba(200,232,255,.75)" stroke="#8fbfe6" strokeWidth="3" transform={`rotate(28 ${wingRx} 205)`} />
        </>
      )}

      {/* tail */}
      {isB ? (
        <g transform={`translate(${tailX},262)`}>
          <circle cx="-14" cy="-8" r="10" fill="#fff" stroke="#d8cfe6" strokeWidth="2" /><circle cx="14" cy="-8" r="10" fill="#fff" stroke="#d8cfe6" strokeWidth="2" />
          <circle cx="0" cy="12" r="10" fill="#fff" stroke="#d8cfe6" strokeWidth="2" /><circle cx="0" cy="0" r="17" fill={u('furB')} stroke="#d8cfe6" strokeWidth="2" />
        </g>
      ) : (
        <g transform={`translate(${tailX},256)`}>
          <path d="M-6 20 Q44 10 42 -34 Q40 -70 16 -62 Q24 -26 -10 -6Z" fill={u('furW')} stroke="#5a6a85" strokeWidth="2.5" strokeLinejoin="round" />
          <path d="M16 -62 Q40 -70 42 -34 Q38 -50 26 -54Z" fill="#eef3f9" />
          <path d="M2 8 Q32 2 33 -28" stroke="#b3c1d4" strokeWidth="4" fill="none" strokeLinecap="round" />
        </g>
      )}

      {/* ears */}
      {isB ? (
        <>
          <g transform={`rotate(${-(6 + droop * 30)} 126 104)`}><ellipse cx="126" cy="54" rx="16" ry="52" fill={u('furB')} stroke="#d8cfe6" strokeWidth="2.5" /><ellipse cx="126" cy="60" rx="8.5" ry="38" fill="#ffb3cc" /><ellipse cx="126" cy="64" rx="4.5" ry="28" fill="#ffd6e4" /></g>
          <g transform={`rotate(${6 + droop * 30} 174 104)`}><ellipse cx="174" cy="54" rx="16" ry="52" fill={u('furB')} stroke="#d8cfe6" strokeWidth="2.5" /><ellipse cx="174" cy="60" rx="8.5" ry="38" fill="#ffb3cc" /><ellipse cx="174" cy="64" rx="4.5" ry="28" fill="#ffd6e4" /></g>
        </>
      ) : (
        <g>
          <path d="M86 126 L88 36 Q90 30 98 35 L142 92Z" fill={u('furW')} stroke="#5a6a85" strokeWidth="2.5" strokeLinejoin="round" /><path d="M99 114 L98 56 L132 94Z" fill="#d3dde9" />
          <path d="M105 104 L105 76 M112 102 L115 82" stroke="#f2f6fb" strokeWidth="3" strokeLinecap="round" /><path d="M88 36 Q90 30 98 35 L103 46 Q95 44 89 52Z" fill="#4d5d78" />
          <path d="M214 126 L212 36 Q210 30 202 35 L158 92Z" fill={u('furW')} stroke="#5a6a85" strokeWidth="2.5" strokeLinejoin="round" /><path d="M201 114 L202 56 L168 94Z" fill="#d3dde9" />
          <path d="M195 104 L195 76 M188 102 L185 82" stroke="#f2f6fb" strokeWidth="3" strokeLinecap="round" /><path d="M212 36 Q210 30 202 35 L197 46 Q205 44 211 52Z" fill="#4d5d78" />
        </g>
      )}

      {/* body */}
      <ellipse cx="150" cy="218" rx={R} ry="66" fill={furFill} stroke={line} strokeWidth="2.5" />
      {isB ? <ellipse cx="150" cy="236" rx={Math.round(R * 0.62)} ry="44" fill={u('bellyB')} /> : (
        <g>
          <path d={`M${chestL} 190 Q150 280 ${chestR} 190 Q150 212 ${chestL} 190Z`} fill={u('chestW')} />
          <path d={`M${chestL} 190 L128 206 L138 192 L150 212 L162 192 L172 206 L${chestR} 190Z`} fill="#eef3f9" stroke="#b3c1d4" strokeWidth="1.5" strokeLinejoin="round" />
        </g>
      )}
      <ellipse cx={armLx} cy="214" rx="17" ry="30" fill={furFill} stroke={line} strokeWidth="2.5" transform={`rotate(14 ${armLx} 214)`} />
      <ellipse cx={armRx} cy="214" rx="17" ry="30" fill={furFill} stroke={line} strokeWidth="2.5" transform={`rotate(-14 ${armRx} 214)`} />
      {[armLx, armRx].map((x) => <g key={x} transform={`translate(${x},238)`}><path d="M-4 -2 L-5 6 M3 -2 L4 6" stroke={line} strokeWidth="2" strokeLinecap="round" /></g>)}
      {!worn?.feet && [f1, f2].map((x) => (
        <g key={x}>
          <ellipse cx={x} cy="282" rx="26" ry="13" fill={furFill} stroke={line} strokeWidth="2.5" />
          <g transform={`translate(${x},282)`}><path d="M-8 -2 L-9 8 M0 -4 L0 9 M8 -2 L9 8" stroke={line} strokeWidth="2" strokeLinecap="round" /></g>
        </g>
      ))}
      {on.has('boots') && [f1, f2].map((x) => <g key={x}><path d={foot(x)} fill="#ff8fb8" stroke="#d8336f" strokeWidth="2.5" /><rect x={x - 26} y="270" width="52" height="7" fill="#ffe14d" /></g>)}
      {on.has('sneakers') && [f1, f2].map((x) => <g key={x}><path d={shoe(x)} fill="#fff" stroke="#9aa3b8" strokeWidth="2.5" /><rect x={x - 26} y="278" width="52" height="8" rx="4" fill="#e0453f" /></g>)}

      {on.has('dress') && (
        <>
          <path d={dressD} fill="#ff8fb8" stroke="#d8336f" strokeWidth="2.5" />
          <g>{[[128, 236], [166, 248], [150, 226], [188, 232], [112, 252]].map(([x, y]) => <circle key={x} cx={x} cy={y} r="4" fill="#fff" />)}<rect x={beltX} y="206" width={beltW} height="9" rx="4" fill="#ffe14d" /></g>
        </>
      )}
      {on.has('jersey') && (
        <>
          <path d={jerseyD} fill="#2456b0" stroke="#1b3a8f" strokeWidth="2.5" />
          <text x="150" y="246" textAnchor="middle" fontFamily="Unbounded,Inter,sans-serif" fontWeight="700" fontSize="34" fill="#fff">10</text>
        </>
      )}
      {on.has('medal') && (
        <g><path d="M136 184 L150 214 L164 184Z" fill="#e0453f" /><circle cx="150" cy="218" r="13" fill="#f2b01e" stroke="#b97d0a" strokeWidth="3" />
          <path d="M150 210 L153 216 L159 217 L155 221 L156 227 L150 224 L144 227 L145 221 L141 217 L147 216Z" fill="#fff3b0" /></g>
      )}
      {on.has('starmedal') && (
        <g><path d="M136 184 L150 212 L164 184Z" fill="#2456b0" /><circle cx="150" cy="218" r="14" fill="#dfe5f2" stroke="#8a95b0" strokeWidth="3" />
          <path d="M150 208 L153.5 215 L161 216 L155.5 221 L157 228.5 L150 225 L143 228.5 L144.5 221 L139 216 L146.5 215Z" fill="#f2b01e" /></g>
      )}
      {/* toys, held in the right paw (migration_179) */}
      {on.has('ball') && <g><circle cx={armRx + 14} cy="246" r="17" fill="#ff5a5a" stroke="#c23434" strokeWidth="2.5" /><path d={`M${armRx - 3} 246 Q${armRx + 14} 236 ${armRx + 31} 246`} stroke="#fff" strokeWidth="4" fill="none" /><circle cx={armRx + 8} cy="239" r="3.5" fill="#fff" opacity=".7" /></g>}
      {on.has('teddy') && <g transform={`translate(${armRx + 14},242)`}><circle cx="-11" cy="-20" r="6" fill="#b07a45" /><circle cx="11" cy="-20" r="6" fill="#b07a45" /><ellipse cx="0" cy="10" rx="15" ry="16" fill="#c98d52" stroke="#8a5a2b" strokeWidth="2" /><circle cx="0" cy="-10" r="13" fill="#c98d52" stroke="#8a5a2b" strokeWidth="2" /><ellipse cx="0" cy="-6" rx="6" ry="4.5" fill="#f0d2a8" /><circle cx="-5" cy="-13" r="1.8" fill="#2a160c" /><circle cx="5" cy="-13" r="1.8" fill="#2a160c" /><circle cx="0" cy="-7" r="1.8" fill="#2a160c" /></g>}
      {on.has('kite') && <g><path d={`M${armRx + 6} 236 Q${armRx + 40} 190 ${armRx + 30} 120`} stroke="#6b7280" strokeWidth="1.8" fill="none" /><path d={`M${armRx + 30} 84 L${armRx + 52} 112 L${armRx + 30} 146 L${armRx + 8} 112Z`} fill="#ffe14d" stroke="#d39a00" strokeWidth="2" /><path d={`M${armRx + 30} 84 L${armRx + 30} 146 M${armRx + 8} 112 L${armRx + 52} 112`} stroke="#ff6b6b" strokeWidth="2" /><circle cx={armRx + 6} cy="238" r="5" fill="#fff" stroke="#6b7280" strokeWidth="2" /></g>}
      {on.has('pearls') && <g>{[[106, 176, 5.5], [116, 187, 5.5], [130, 194, 5.5], [150, 197, 6.5], [170, 194, 5.5], [184, 187, 5.5], [194, 176, 5.5]].map(([x, y, r]) => <circle key={x} cx={x} cy={y} r={r} fill="#fff" stroke="#cdd3e0" strokeWidth="1.5" />)}</g>}
      {on.has('scarf') && (
        <g><path d="M102 174 Q150 204 198 174 L202 194 Q150 226 98 194Z" fill="#f2b01e" /><path d="M176 208 L186 252 L208 246 L196 202Z" fill="#e39a0a" />
          <path d="M116 190 L119 204 M138 198 L140 212 M162 198 L163 212 M184 190 L185 203" stroke="#c97d06" strokeWidth="3" /></g>
      )}
      {on.has('bandana') && <g><path d="M104 172 L196 172 L150 228Z" fill="#e0453f" />{[[150, 190], [132, 184], [168, 184], [150, 208]].map(([x, y]) => <circle key={`${x}${y}`} cx={x} cy={y} r="3" fill="#fff" />)}</g>}

      {/* head */}
      {isB ? (
        <g>
          <circle cx={cheekLx} cy="142" r="15" fill={u('furB')} stroke="#d8cfe6" strokeWidth="2.5" /><circle cx={cheekRx} cy="142" r="15" fill={u('furB')} stroke="#d8cfe6" strokeWidth="2.5" />
          <ellipse cx="150" cy="126" rx={hx} ry="50" fill={u('furB')} stroke="#d8cfe6" strokeWidth="2.5" />
          <circle cx={cheekLx} cy="142" r="13" fill={u('furB')} /><circle cx={cheekRx} cy="142" r="13" fill={u('furB')} />
          <path d="M144 78 Q150 90 156 78" stroke="#d8cfe6" strokeWidth="2.5" fill="none" strokeLinecap="round" />
          <path d="M112 104 Q126 97 140 103 M188 104 Q174 97 160 103" stroke="#cfc3e0" strokeWidth="3" fill="none" strokeLinecap="round" />
          <path d="M118 146 Q100 140 84 142 M118 151 Q100 152 84 157 M182 146 Q200 140 216 142 M182 151 Q200 152 216 157" stroke="#bfb1d3" strokeWidth="2" fill="none" strokeLinecap="round" />
        </g>
      ) : (
        <g>
          <path d={ruffL} fill="#dfe7f1" stroke="#8fa0b8" strokeWidth="2" strokeLinejoin="round" /><path d={ruffR} fill="#dfe7f1" stroke="#8fa0b8" strokeWidth="2" strokeLinejoin="round" />
          <ellipse cx="150" cy="126" rx={hx + 6} ry="50" fill={u('furW')} stroke="#5a6a85" strokeWidth="2.5" />
          <path d="M150 76 L139 98 L150 108 L161 98Z" fill="#566a8c" />
          <path d="M116 142 Q124 124 150 124 Q176 124 184 142 Q184 180 150 188 Q116 180 116 142Z" fill="#eef3f9" stroke="#b3c1d4" strokeWidth="1.5" />
          {[[136, 154], [130, 160], [164, 154], [170, 160]].map(([x, y]) => <circle key={x} cx={x} cy={y} r="1.8" fill="#8b9ab3" />)}
          <path d="M112 104 Q126 96 142 106 M188 104 Q174 96 158 106" stroke="#3f4e6a" strokeWidth="5" fill="none" strokeLinecap="round" />
        </g>
      )}
      <circle cx="106" cy="148" r="10" fill="#ff8fb1" opacity={(0.1 + f * 0.0075).toFixed(2)} /><circle cx="194" cy="148" r="10" fill="#ff8fb1" opacity={(0.1 + f * 0.0075).toFixed(2)} />

      {/* eyes */}
      {isB ? (
        <g>
          {[126, 174].map((x, i) => (
            <g key={x} className="bf-eye" style={i ? { animationDelay: '.05s' } : undefined}>
              <ellipse cx={x} cy="123" rx="12" ry="13.5" fill={u('irisB')} /><circle cx={x} cy="123" r="6.5" fill="#1a0f0a" />
              <circle cx={x + 4.5} cy="117.5" r="4.4" fill="#fff" /><circle cx={x - 4.5} cy="129" r="2.2" fill="#fff" opacity=".85" />
            </g>
          ))}
          <path d="M114 113 L107 108 M113 119 L105 118 M117 109 L112 102 M186 113 L193 108 M187 119 L195 118 M183 109 L188 102" stroke="#4a3b5c" strokeWidth="2.6" strokeLinecap="round" />
        </g>
      ) : (
        <g>
          {[[126, -8], [174, 8]].map(([x, r], i) => (
            <g key={x} className="bf-eye" style={i ? { animationDelay: '.05s' } : undefined}>
              <g transform={`rotate(${r} ${x} 122)`}><ellipse cx={x} cy="122" rx="12.5" ry="10" fill={u('irisW')} /><ellipse cx={x} cy="122" rx="4.6" ry="7.6" fill="#1a1210" /><circle cx={x + 4} cy="118" r="3.4" fill="#fff" /></g>
            </g>
          ))}
          <path d="M112 119 Q126 109 141 117 M188 119 Q174 109 159 117" stroke="#222b40" strokeWidth="4" fill="none" strokeLinecap="round" />
        </g>
      )}
      {tired && (
        <>
          <path d="M113 122 A13 13 0 0 1 139 122Z" fill={lidFill} stroke={line} strokeWidth="2" />
          <path d="M161 122 A13 13 0 0 1 187 122Z" fill={lidFill} stroke={line} strokeWidth="2" />
        </>
      )}

      {/* nose and mouth */}
      {isB ? (
        <g>
          <path d="M142 134 Q150 127 158 134 Q156 142 150 146 Q144 142 142 134Z" fill="#ff8fb1" stroke="#e0658f" strokeWidth="1.5" strokeLinejoin="round" /><ellipse cx="147" cy="133" rx="3" ry="1.6" fill="#ffd2e0" />
          <path d="M150 146 L150 152" stroke="#b79ab5" strokeWidth="2.5" strokeLinecap="round" />
          {flat && <path d="M141 158 L159 158" stroke="#6b5a78" strokeWidth="3.2" strokeLinecap="round" />}
          {smile && <path d="M150 152 Q144 161 136 155 M150 152 Q156 161 164 155" stroke="#5b3b55" strokeWidth="3.2" fill="none" strokeLinecap="round" />}
          {big && <path d="M150 152 Q142 170 130 156 M150 152 Q158 170 170 156" stroke="#5b3b55" strokeWidth="3.2" fill="none" strokeLinecap="round" />}
          {eating && <ellipse cx="150" cy="160" rx="12" ry="10" fill="#5b1e3f" />}
          {!eating && <g><rect x="144" y="156" width="6" height="10" rx="2" fill="#fff" stroke="#d8cfe6" strokeWidth="1.2" /><rect x="150" y="156" width="6" height="10" rx="2" fill="#fff" stroke="#d8cfe6" strokeWidth="1.2" /></g>}
        </g>
      ) : (
        <g>
          <path d="M133 136 Q150 125 167 136 Q165 151 150 156 Q135 151 133 136Z" fill="#2b3346" /><ellipse cx="144" cy="136" rx="6" ry="2.6" fill="#66749a" />
          <path d="M150 153 L150 161" stroke="#4a566e" strokeWidth="3" strokeLinecap="round" />
          {flat && <path d="M139 168 Q150 166 161 168" stroke="#4a566e" strokeWidth="3.4" fill="none" strokeLinecap="round" />}
          {smile && <path d="M150 161 Q140 173 128 165 M150 161 Q160 173 172 165" stroke="#4a566e" strokeWidth="3.4" fill="none" strokeLinecap="round" />}
          {big && <g><path d="M138 170 Q150 192 162 170Z" fill="#ff8fa0" /><path d="M150 161 Q138 183 124 166 M150 161 Q162 183 176 166" stroke="#4a566e" strokeWidth="3.4" fill="none" strokeLinecap="round" /></g>}
          {eating && <g><ellipse cx="150" cy="172" rx="14" ry="11" fill="#5b1e3f" /><path d="M140 176 Q150 190 160 176Z" fill="#ff8fa0" /></g>}
        </g>
      )}

      {/* face and head clothes */}
      {on.has('heartglass') && (
        <g>
          <path d="M0 9 C-20 -6 -15 -22 0 -11 C15 -22 20 -6 0 9Z" transform="translate(126,124) scale(1.15)" fill="rgba(255,120,170,.4)" stroke="#d8336f" strokeWidth="3.5" />
          <path d="M0 9 C-20 -6 -15 -22 0 -11 C15 -22 20 -6 0 9Z" transform="translate(174,124) scale(1.15)" fill="rgba(255,120,170,.4)" stroke="#d8336f" strokeWidth="3.5" />
          <path d="M144 118 L156 118" stroke="#d8336f" strokeWidth="3.5" />
        </g>
      )}
      {on.has('roundglass') && <g><circle cx="126" cy="122" r="19" fill="rgba(255,255,255,.14)" stroke="#2b2145" strokeWidth="4.5" /><circle cx="174" cy="122" r="19" fill="rgba(255,255,255,.14)" stroke="#2b2145" strokeWidth="4.5" /><path d="M145 120 L155 120" stroke="#2b2145" strokeWidth="4.5" /></g>}
      {on.has('sunglass') && (
        <g>
          <path d="M104 110 H146 V124 Q146 140 125 140 Q104 140 104 124Z" fill="#1d2440" stroke="#0e1428" strokeWidth="3" />
          <path d="M196 110 H154 V124 Q154 140 175 140 Q196 140 196 124Z" fill="#1d2440" stroke="#0e1428" strokeWidth="3" />
          <path d="M146 114 L154 114" stroke="#0e1428" strokeWidth="4" /><path d="M110 116 L124 116 M162 116 L176 116" stroke="rgba(255,255,255,.45)" strokeWidth="3" strokeLinecap="round" />
        </g>
      )}
      {on.has('bow') && (
        <g transform="translate(112,92) rotate(-18)"><path d="M0 0 L-26 -15 L-26 15Z" fill="#ff6fa5" stroke="#d8336f" strokeWidth="2" /><path d="M0 0 L26 -15 L26 15Z" fill="#ff6fa5" stroke="#d8336f" strokeWidth="2" /><circle r="7" fill="#e0457f" /></g>
      )}
      {on.has('flowers') && (
        <g>
          <Flower x={104} y={96} fill="#ffb3d1" /><Flower x={127} y={88} fill="#ffffff" stroke="#e6dff0" /><Flower x={150} y={84} fill="#c9a8ff" />
          <Flower x={173} y={88} fill="#ffffff" stroke="#e6dff0" /><Flower x={196} y={96} fill="#ffb3d1" />
        </g>
      )}
      {on.has('tiara') && <g><path d="M116 98 L122 76 L136 90 L150 70 L164 90 L178 76 L184 98Z" fill="#dfe5f2" stroke="#8a95b0" strokeWidth="3" strokeLinejoin="round" /><circle cx="150" cy="84" r="5" fill="#ff6fa5" /><circle cx="124" cy="88" r="3.5" fill="#6ec3ff" /><circle cx="176" cy="88" r="3.5" fill="#6ec3ff" /></g>}
      {on.has('cap') && (
        <g><path d="M108 102 Q108 64 150 64 Q192 64 192 102Z" fill="#2456b0" stroke="#1b3a8f" strokeWidth="3" /><path d="M104 102 Q150 114 218 100 Q204 118 150 116 Q116 114 104 106Z" fill="#1b3a8f" />
          <circle cx="150" cy="63" r="5" fill="#f2b01e" /><path d="M138 84 L150 78 L162 84 L150 96Z" fill="#fff" opacity=".9" /></g>
      )}
      {on.has('headband') && <g><rect x="98" y="92" width="104" height="13" rx="6" fill="#e0453f" /><path d="M200 98 L226 86 L222 100 L228 112 L204 104Z" fill="#c9332e" /></g>}
      {on.has('crown') && <g><path d="M110 96 L106 60 L130 78 L150 52 L170 78 L194 60 L190 96Z" fill="#f2b01e" stroke="#b97d0a" strokeWidth="3" strokeLinejoin="round" /><circle cx="150" cy="60" r="6" fill="#e0453f" /><circle cx="106" cy="62" r="5" fill="#2b9bd6" /><circle cx="194" cy="62" r="5" fill="#2b9bd6" /></g>}
      {on.has('santa') && <g><path d="M106 100 Q112 56 160 52 Q198 52 214 86 L222 104 Q190 74 168 78 Q194 86 194 100Z" fill="#e0453f" stroke="#a82a25" strokeWidth="2.5" strokeLinejoin="round" /><rect x="100" y="92" width="100" height="16" rx="8" fill="#fff" stroke="#dfe5f2" strokeWidth="2" /><circle cx="222" cy="106" r="10" fill="#fff" stroke="#dfe5f2" strokeWidth="2" /></g>}
      {on.has('hphones') && <g><path d="M96 132 Q96 70 150 70 Q204 70 204 132" stroke="#2b2145" strokeWidth="9" fill="none" strokeLinecap="round" /><rect x="82" y="116" width="30" height="46" rx="14" fill="#e0453f" /><rect x="188" y="116" width="30" height="46" rx="14" fill="#e0453f" /></g>}

      {glow && (
        <g>
          <path className="bf-spk" d="M70 120 L74 130 L84 134 L74 138 L70 148 L66 138 L56 134 L66 130Z" fill="#fff3b0" />
          <path className="bf-spk" style={{ animationDelay: '.7s' }} d="M236 96 L239 104 L247 107 L239 110 L236 118 L233 110 L225 107 L233 104Z" fill="#fff3b0" />
          <path className="bf-spk" style={{ animationDelay: '1.3s' }} d="M230 200 L234 210 L244 214 L234 218 L230 228 L226 218 L216 214 L226 210Z" fill="#fff3b0" />
          <path className="bf-spk" style={{ animationDelay: '1.9s' }} d="M64 214 L67 221 L74 224 L67 227 L64 234 L61 227 L54 224 L61 221Z" fill="#fff3b0" />
        </g>
      )}
    </svg>
  )
}
