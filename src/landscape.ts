// The hiking trail shares one coordinate space with its progress marker.
const trail = [[364,203],[330,196],[292,174],[254,171],[215,148],[183,151],[149,123],[117,118],[88,91]];

export function trailPoint(percent:number) {
  const position = (trail.length-1) * Math.max(0,Math.min(100,percent)) / 100;
  const index = Math.min(trail.length-2, Math.floor(position));
  return trail[index].map((value,axis)=>value+(trail[index+1][axis]-value)*(position-index));
}

// Fixed spacing keeps the horizon still when a reading or a setting changes.
function forest(start:number,end:number,base:number,count:number,height:number) {
  return Array.from({length:count},(_,i)=>{
    const x=start+(end-start)*i/count;
    const y=base+Math.sin(i*.38)*4+(x-start)*.15;
    const h=height*(.32+.68*Math.sin(i*47.7+8)**2);
    return `<path transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${(h/100).toFixed(2)})" d="M-2 0v-13h-22l14-24h-9l13-23h-7L0-100 13-60H6l13 23h-9l14 24H2V0Z"/>`;
  }).join('');
}

const stars = Array.from({length:32},(_,i)=>`<circle cx="${(i*137+42)%620}" cy="${8+(i*43)%112}" r="${i%4===0?1.5:.8}" opacity="${.3+i%5*.12}"/>`).join('');
const reflections = Array.from({length:21},(_,i)=>{
  const x=213+Math.sin(i*31)*i*2.3, width=8+Math.cos(i*29)**2*58;
  return `M${x.toFixed(0)} ${246+i*3}h${width.toFixed(0)}`;
}).join('');

export function landscape(id:string,progress?:number) {
  const [x,y]=trailPoint(progress??0);
  const points=trail.map(p=>p.join(',')).join(' ');
  const completed=trail.slice(0,Math.floor((progress??0)*(trail.length-1)/100)+1);
  const covered=[...completed,[x,y]].map(p=>p.join(',')).join(' ');
  return `<svg class="landscape" viewBox="0 0 640 340" aria-hidden="true" focusable="false" preserveAspectRatio="${id==='home'?'xMinYMid slice':'xMidYMid slice'}">
    <defs>
      <linearGradient id="${id}-sky" x2="0" y2="1">
        <stop stop-color="var(--sky)"/><stop offset=".36" stop-color="var(--haze)"/><stop offset=".66" stop-color="var(--dawn)"/>
      </linearGradient>
      <linearGradient id="${id}-lake" x2="0" y2="1"><stop stop-color="var(--water)"/><stop offset="1" stop-color="#0b2032"/></linearGradient>
      <radialGradient id="${id}-glow"><stop stop-color="var(--sun)" stop-opacity=".75"/><stop offset="1" stop-color="var(--sun)" stop-opacity="0"/></radialGradient>
      <linearGradient id="${id}-shade"><stop offset=".32" stop-color="#0c2136" stop-opacity="0"/><stop offset=".85" stop-color="#0c2136" stop-opacity=".94"/></linearGradient>
      <linearGradient id="${id}-floor" x2="0" y2="1"><stop offset=".5" stop-color="#091e31" stop-opacity="0"/><stop offset="1" stop-color="#091e31"/></linearGradient>
    </defs>
    <path fill="url(#${id}-sky)" d="M0 0H640V340H0Z"/>
    <g fill="#fff">${stars}</g>
    <g class="sun-rise">
      <circle cx="224" cy="119" r="141" fill="url(#${id}-glow)"/>
      <circle class="sun-disc" cx="224" cy="119" r="45" fill="var(--sun)"/>
      <path class="crescent" d="M234 76a45 45 0 1 0 33 55 40 40 0 0 1-33-55Z" fill="#fff6d7"/>
      <g class="constellation" stroke="#fff1d7" stroke-width="1.2">
        <path d="M66 46 113 30 148 58 117 75 113 30M148 58 186 34" fill="none" opacity=".65"/>
        <g fill="#fff1d7"><circle cx="66" cy="46" r="3"/><circle cx="113" cy="30" r="3"/><circle cx="148" cy="58" r="2.5"/><circle cx="117" cy="75" r="2.5"/><circle cx="186" cy="34" r="3"/></g>
      </g>
      <g stroke="var(--sun)" opacity=".45" fill="none"><circle cx="224" cy="119" r="61"/><circle cx="224" cy="119" r="80" stroke-dasharray="1 5"/></g>
    </g>
    <g fill="none" stroke="#182c43" stroke-width="2.1" stroke-linecap="round" class="birds">
      <path d="M305 83q7-2 12 4 5-9 13-9M337 66q5-2 9 3 3-6 9-6M294 61q4-1 7 2 3-5 7-5"/>
    </g>
    <path fill="var(--far)" d="M0 167 56 122 112 157 156 129 185 148 224 164 262 142 277 143 335 106 362 123 378 121 412 149 481 109 514 126 548 100 640 149V248H0Z"/>
    <path fill="var(--dawn)" opacity=".52" d="M259 153 335 106 368 130 339 120 349 138 326 124 293 150 300 139ZM448 132 481 109 496 117 476 118Z"/>
    <path fill="var(--ridge)" d="M0 101 50 75 70 84 104 126 145 142 170 163 205 179 246 200 299 179 319 183 368 158 412 183 500 136 640 185V253H0Z"/>
    <path fill="var(--dusk)" d="M0 110 32 127 88 91 116 118 149 123 183 151 215 148 254 171 292 174 330 196 364 203 398 226 430 221 470 246 494 249H0Z"/>
    <path fill="var(--snow)" opacity=".65" d="M20 155 88 91 116 118 149 123 183 151 215 148 254 171 218 158 191 164 135 135 114 135 91 118 79 136 83 111 56 142 65 122Z"/>
    <path fill="#25435a" opacity=".85" d="M0 151 40 142 63 164 98 166 143 195 167 194 192 207 244 215 315 246H0Z"/>
    <path fill="#172f47" d="M640 108 571 145 512 156 460 191 416 196 374 220 319 229 289 245H640Z"/>
    <path fill="url(#${id}-lake)" d="M0 243H640V340H0Z"/>
    <path d="${reflections}" stroke="var(--sun)" stroke-width="1.2" opacity=".53"/>
    <g fill="#142f42">${forest(0,164,224,32,42)}<path d="M0 209 95 230 190 251 84 258H0Z"/></g>
    <g fill="#0b2235">${forest(0,120,271,14,116)}<path d="M0 244 67 258 103 277 188 297 230 325 342 340H0Z"/></g>
    <path fill="#0a1e30" d="M640 211 557 235 498 257 453 260 386 295 333 307 270 340H640Z"/>
    ${progress===undefined?'':`<path fill="url(#${id}-shade)" d="M0 0H640V340H0Z"/><path fill="url(#${id}-floor)" d="M0 0H640V340H0Z"/><g class="trail-line" stroke-linejoin="round" stroke-linecap="round">
      <polyline points="${points}" fill="none" stroke="#fff4d3" stroke-width="2" stroke-dasharray="3 6"/>
      <polyline class="trail-fill" points="${covered}" fill="none" stroke="var(--highlight)" stroke-width="4"/>
      <path d="M88 92V57" stroke="#fff5dc" stroke-width="3"/><path d="M89 57l27 8-27 10Z" fill="var(--highlight)"/>
      <g class="trail-marker" data-progress="${progress}" transform="translate(${x} ${y})"><circle r="14" fill="var(--highlight)" opacity=".28"/><circle r="7" fill="var(--highlight)" stroke="#fff" stroke-width="3"/></g>
    </g>`}
  </svg>`;
}
