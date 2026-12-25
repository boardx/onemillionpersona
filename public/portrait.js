// Geometry is local to each SVG. The palette is independent of location and profession.
const bg = ['#d8e7df','#e8decf','#d4e3ec','#f0d9cd','#e1dfec','#eadfbd','#d2e4e3','#e4e7d5']
const fabrics = ['#395970','#853f3e','#517e70','#2b394a','#b45e40','#6680a3','#246760','#635779','#cf983e','#3c4b57','#6b744a']
const skins = ['#facaa1','#edac80','#e5a379','#f4bc95','#b87351','#92573f','#cf8e62','#f3b58a']
const hairs = ['#282834','#392d2c','#493536','#754530','#212935','#352a25','#51352a','#95603b','#25232c']
const silver = ['#74767e','#b2aba0','#504d50','#c1c2bd']
const ink = '#28212a'
const shade = '#592622'
const paper = '#fff9eb'

function seeded(id) {
  let a = 2166136261
  for (const c of String(id)) a = Math.imul(16777619, a ^ c.charCodeAt(0))
  return n => {
    a = (a + 0x6D2B79F5) | 0
    let v = Math.imul(a ^ (a >>> 15), a | 1)
    v ^= v + Math.imul(v ^ (v >>> 7), v | 61)
    return Math.floor((((v ^ (v >>> 14)) >>> 0) / 4294967296) * n)
  }
}

const path = (color, d, alpha = 1) => `<path fill="${color}" d="${d}" opacity="${alpha}"/>`
const line = (color, d, width, alpha = 1) => `<path stroke="${color}" d="${d}" stroke-width="${width}" fill="none" opacity="${alpha}"/>`
const oval = (color, x, y, rx, ry, alpha = 1) => `<ellipse fill="${color}" cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" opacity="${alpha}"/>`

function backdrop(r) {
  const shapes = [
    oval(paper,239,93,96,96,.37) + path(ink,'M0 123Q90 130 145 240H0Z',.06),
    path(paper,'M60 240V126a120 112 0 0 1 240 0V240Z',.4),
    path(paper,'M0 0H360L0 188Z',.28) + oval(ink,315,264,120,120,.055),
    oval(paper,99,101,83,83,.4) + path(ink,'M360 20Q273 72 235 240H360Z',.045),
    path(paper,'M0 33Q88 206 360 110V240H0Z',.33),
  ]
  return path(bg[r(bg.length)],'M0 0H360V240H0Z') + shapes[r(shapes.length)]
}

const faces = [
  'M-50 100Q-50 43 0 42Q51 44 51 99L49 130Q46 151 18 165Q8 170 -4 166Q-36 155 -45 135Z',
  'M-50 97Q-51 44 1 43Q51 44 51 96V129Q51 144 26 161Q18 166 10 166L-2 165Q-38 150 -44 138Z',
  'M-49 97Q-47 41 0 42Q52 44 51 101L49 131Q42 161 9 165Q-36 163 -45 130Z',
  'M-48 97Q-49 43 1 42Q50 42 50 97L47 126Q44 145 17 166Q8 173 -2 167Q-35 147 -41 130Z',
]

// Back, fringe and highlights of each hairstyle.
const haircuts = [
  ['M-55 106C-68 41 -25 23 14 29Q67 34 54 111Z',
   'M-52 110Q-72 67 -54 49L-64 44Q-32 44 -17 23Q-7 24 -7 31Q23 13 46 29L38 35Q72 47 51 109L44 92Q46 72 34 62Q13 80 -31 74Q-43 79 -46 107Z',
   'M-40 60Q-11 60 17 38M-25 66Q3 64 19 49'],
  ['M-56 106Q-64 31 -2 32Q55 28 56 106Z',
   'M-51 113Q-70 70 -45 48C-27 27 11 28 32 42Q62 45 51 107L47 100Q47 71 26 64Q5 61 -10 64Q-35 63 -38 79L-44 111Z',
   'M-42 55Q-24 40 0 43'],
  ['M-55 112Q-71 24 2 27Q66 28 54 108Z',
   'M-52 110Q-63 97 -58 72Q-72 59 -52 46Q-51 29 -27 30Q-16 13 -1 25Q21 12 29 30Q55 23 53 49Q68 61 55 77L49 107L44 81Q32 80 31 66Q17 84 6 73Q-11 87 -22 70Q-43 76 -42 95L-47 111Z',
   'M-49 57Q-48 46 -35 45M-23 40Q-15 29 -5 37M12 34Q24 30 28 44'],
  ['M-55 104Q-63 28 1 33Q61 32 54 107Z',
   'M-51 109Q-67 78 -55 56Q-43 29 -23 36C-7 17 32 17 47 36Q65 59 47 79Q54 70 35 58Q11 90 -33 87Q-21 84 -15 76Q-40 80 -44 109Z',
   'M-37 66Q-4 65 14 39M-5 69Q18 58 21 45'],
  ['M-54 105Q-65 44 -1 40Q61 39 54 107Z',
   'M-48 109Q-65 77 -44 50Q-23 28 7 37C32 34 62 59 50 104L45 85Q44 67 30 57Q3 53 -21 57Q-38 58 -42 81L-45 109Z',
   'M-33 49L-30 52M-24 45L-21 48M-13 43L-10 46M-2 42L1 45'],
  ['M-54 121C-73 64 -43 26 1 29C64 29 55 84 62 119Q61 173 94 181Q61 209 16 184L-11 186Q-76 213 -95 176Q-71 177 -54 121Z',
   'M-56 125C-83 44 -21 17 7 33C53 24 72 81 51 116Q47 85 34 77Q14 64 11 48Q7 74 -24 85Q-49 93 -46 127Q-52 114 -39 91Q-52 98 -56 125Z',
   'M-54 90Q-50 43 -10 44M-46 75Q-28 73 -5 51M23 49Q24 60 42 72'],
  ['M-56 102Q-65 43 -12 31Q55 21 59 92Q57 150 71 159Q25 186 -45 167L-44 155L-49 166Q-62 163 -70 155Q-56 148 -56 102Z',
   'M-58 118Q-73 44 -15 30Q63 18 57 116L46 132L42 79L17 81L12 68L12 82L-22 81L-19 71L-26 81L-39 81Q-47 95 -42 135Q-53 128 -58 118Z',
   'M-48 76Q-46 47 -18 43M-38 66Q-33 54 -22 51M19 45Q35 51 36 70'],
  ['M-52 112C-63 68 -42 38 -16 35Q-9 3 23 11Q48 19 42 44Q62 64 54 104L35 147L-38 139Z',
   'M-52 109C-76 60 -43 30 2 32Q70 28 51 106L48 90Q32 75 26 51Q14 71 -19 75Q-44 85 -42 115Q-49 102 -44 93Q-52 98 -52 109Z',
   'M-42 64Q-21 41 6 44M-30 66Q-11 64 7 50M3 24Q18 13 31 27'],
  ['M-56 108Q-61 37 -5 31Q55 30 52 106Q56 150 74 185Q8 208 -72 186Z',
   'M-56 111Q-65 46 -23 33Q-7 21 13 27Q66 25 56 101L64 155Q65 174 50 189L46 178Q60 148 44 88Q21 79 19 54Q-4 94 -40 94C-49 137 -31 160 -54 194L-62 190Z',
   'M-49 83Q-40 48 -12 44M-35 79Q-7 68 3 48M31 48Q45 57 46 76'],
  ['M-55 110Q-71 51 -21 29Q58 16 55 112Q54 153 28 155L-46 149Z',
   'M-52 112Q-65 94 -57 78Q-69 35 -29 38Q-10 14 22 27Q71 42 52 108L46 106Q48 75 20 63Q10 90 -19 85Q-10 82 -6 72Q-23 87 -42 84L-45 116Z',
   'M-47 67Q-42 48 -25 48M-26 70Q2 63 8 40M24 44Q41 48 47 66'],
]

function outfit(r, color, skin) {
  const shape = 'M-118 248Q-111 207 -89 198L-29 177L29 177L88 198Q111 205 119 248Z'
  const neck = path(skin,'M-20 140H24L25 170Q26 177 35 180L33 184Q2 221 -31 184L-32 180Q-21 175 -20 171Z') +
    path(shade,'M-20 148L24 152V168Q8 179 -19 180L-22 174Z',.19)
  const ridges = path(ink,'M-81 213L-71 240H-84ZM75 241L81 217L84 241Z',.12)
  const collar = 'M-23 167L2 196L-22 216L-42 183ZM26 167L2 196L23 216L42 183Z'
  const lapels = 'M-27 172L-61 192L-51 205L-64 215L-32 240H-10ZM29 172L61 192L51 205L64 215L32 240H11Z'
  const base = path(color,shape) + ridges + neck
  return base + [
    line(ink,'M-35 181Q-1 228 37 181',7,.18),
    path(paper,'M-29 174L2 197L29 174L13 240H-10Z') + path(paper,collar) + path(paper,lapels,.18) + line(ink,'M2 198V240',1,.28),
    path(color,'M-31 172Q0 182 31 172L36 204Q9 221 -34 206Z') +
      path(ink,'M-31 172Q0 182 31 172L33 193Q0 202 -31 193Z',.16),
    path(color,'M-33 180L1 196L35 178L29 222H-24Z') + path(paper,collar,.36) +
      line(ink,'M2 200V240',2,.18) + oval(paper,-3,215,2,2) + oval(paper,-3,231,2,2),
    path(skin,'M-31 181L1 213L33 181Z') + path(paper,'M-36 178L-4 229L35 178L26 171L0 203L-25 171Z') +
      line(paper,'M-42 182L-4 237L41 182',3,.76),
    path(color,'M-24 163L-49 164Q-97 170 -62 210L-6 224Q-46 192 -24 163M24 163Q103 161 62 210L8 224Q41 181 24 163Z') +
      path(ink,'M-50 178L1 211L48 178L12 221H-8Z',.14) + line(paper,'M-12 212L-11 240M21 207L19 236',3,.85),
  ][r(6)]
}

function expression(r, mature, glasses) {
  const eyes = [
    oval(ink,-16,109,3.8,5.5) + oval(ink,25,109,3.8,5.5),
    oval(ink,-16,109,3.6,4.4) + oval(ink,25,109,3.6,4.4) +
    line(ink,'M-22 106Q-16 104 -12 106M21 106Q27 104 31 106',1.8),
    line(ink,'M-23 111Q-17 103 -10 110M19 110Q25 103 32 110',3.1),
  ]
  const smiles = [
    line('#77352e','M-7 140Q4 152 19 139',2.6),
    path('#79362f','M-11 138Q6 143 22 137Q9 160 -11 138Z') + path(paper,'M-7 139Q5 141 18 138Q9 147 -7 139Z'),
    line('#6c342d','M-6 142Q6 145 16 140',2.6),
    path('#a74d45','M-8 140Q-2 138 6 139Q11 137 19 139Q6 153 -8 140Z') + line('#763732','M-7 140Q7 143 19 139',1.4),
  ]
  const brow = ['M-28 96Q-21 90 -9 94M18 94Q27 89 35 94','M-27 96L-10 95M18 95L33 93','M-27 94Q-18 88 -9 94M19 95Q27 89 35 96']
  const nose = ['M5 109L10 125L4 127','M7 115Q8 120 11 124Q10 128 4 128','M7 113L9 123Q13 130 2 128']
  return oval('#b94c43',-27,124,10,5.5,.22) + oval('#b94c43',35,123,9,5.5,.22) +
    line(ink,brow[r(3)],3+r(3),.86) + eyes[r(5)%3] + line(shade,nose[r(3)],2,.56) + smiles[r(4)] +
    (mature ? line(shade,'M-36 112L-28 114M34 113L41 111M-13 132Q-19 135 -18 141M24 132Q29 134 29 139',1.4,.34) : '') +
    (r(6) === 0 ? line(shade,'M-30 121h.1M-24 124h.1M-18 121h.1M36 123h.1M31 120h.1M40 119h.1',2.8,.4) : '') + glasses
}

function eyewear(r) {
  const frame = r(2) ? ink : '#683d2b'
  const d = r(2) ? 'M-34 102Q-36 120 -21 122Q-4 125 -2 102Q-15 99 -34 102ZM12 102Q13 124 29 122Q43 121 43 102Q30 99 12 102Z'
    : 'M-33 109a15 15 0 1 0 30 0a15 15 0 1 0 -30 0M12 109a15 15 0 1 0 30 0a15 15 0 1 0 -30 0'
  return path(paper,d,.12) + line(frame,d+'M-3 105Q5 102 12 105M-33 105L-49 108M43 105L50 107',2.6)
}

export function portrait(p) {
  const r = seeded(p.id)
  const mature = p.age >= 50
  const skin = skins[r(skins.length)]
  const hair = mature && r(10) < (p.age >= 60 ? 8 : 4) ? silver[r(silver.length)] : hairs[r(hairs.length)]
  const [back, front, highlights] = haircuts[p.gender === '女' ? 5 + r(5) : r(5)]
  const face = faces[r(faces.length)]
  const glasses = r(10) < (mature ? 6 : 3) ? eyewear(r) : ''
  const beard = p.gender === '男' && p.age >= 25 && r(4) === 0
  const earrings = p.gender === '女' && r(3) ? (r(2) ?
    line('#f6cf77','M-52 128a5 9 0 1 0 .1 0M51 128a5 9 0 1 0 .1 0',2.6) :
    oval(paper,-51,128,4,4) + oval(paper,51,128,4,4)) : ''
  const ears = oval(skin,-49,116,10,14) + oval(skin,49,116,9,14) +
    line(shade,'M-55 114Q-50 108 -47 120M54 114Q51 110 49 119',2.5,.4)
  const facialHair = beard ? path(hair,'M-45 115Q-36 141 -8 152Q6 159 20 151Q40 142 49 118Q49 149 26 160Q7 178 -20 159Q-43 148 -45 115Z',.88) +
    path(hair,'M-11 141Q-3 128 6 134Q14 129 23 141Q13 140 6 138Q2 139 -11 141Z') : ''
  const body = outfit(r,fabrics[r(fabrics.length)],skin)
  const width = [1,.96,1.04][r(3)]
  const tilt = r(9)-4
  const mirror = r(2) ? -1 : 1
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 240" preserveAspectRatio="xMidYMid slice" aria-hidden="true" stroke-linecap="round" stroke-linejoin="round">
    ${backdrop(r)}
    <g transform="translate(180 0) scale(${mirror} 1)">
      <g transform="rotate(${tilt} 0 151) scale(${width} 1)">${path(hair,back)}</g>
      ${body}
      <g transform="rotate(${tilt} 0 151) scale(${width} 1)">
        ${ears}${path(skin,face)}
        ${path(shade,'M-45 86Q-44 138 -8 164Q-33 153 -42 135Z',.095)}
        ${facialHair}${expression(r,mature,glasses)}
        ${earrings}${path(hair,front)}${line(paper,highlights,3,.16)}
      </g>
    </g>
  </svg>`
}
