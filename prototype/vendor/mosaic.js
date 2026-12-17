/* The host: Sarvam's agent in the room, drawn as one more member of Sarvam's Indus agent family. Sixth cut, 16 Dec 2026.
   Same body as the Indus agents: a stepped round blob on a 10 x 10 grid of square pixels, a mosaic of six tones of one hue,
   lighter pixels hatched, two pill eye gaps, and a bite out of the bottom right holding a small badge.
   What makes it the host: a graphite mosaic (neutral, so friends' colours show), and a group badge instead of the phone.
   Each friend owns a slice of the pixels. When they say yes, their slice turns their colour, so the host fills up as people agree.
   Drawn fresh in code from the family's rules, never traced. Needs Sarvam brand approval before real use.
   Host.svg({state, size, dark, live, bg, halo, tile, friends, yes:[colour per friend who said yes], open (quiet friend), fresh (friend who just said yes), pick}) */
(function(root){
const STATES=['idle','working','choosing','needs','done','stuck','quiet'];
/* Six tones, deepest first. The Indus agents use the same ramp shape in blue, green and orange. */
const FAMILY={blue:['#2445B2','#3959B7','#516FC6','#6883D1','#8097DE','#ACBAE5'],green:['#3E5724','#48612D','#58723C','#677B52','#7E9168','#A3B394'],orange:['#D55E1A','#F1772C','#E68D5C','#EC9E6E','#F2AD88','#F4CBB1']};
const THEME={
  light:{ramp:['#1E2133','#33374D','#4B5068','#6A6F88','#9094AB','#BABDCC'],warm:['#D44A00','#DC4F00','#F9730C','#FF9447','#FFB27A','#FFE4D0'],dim:'#C9CBD5',done:'#3B7320',stuck:'#6E7185',tile:'#F5F5F5',bg:'#FFFFFF',hatch:'#FFFFFF'},
  dark:{ramp:['#F2F1F7','#D6D5E2','#B7B7CA','#9596AF','#76788F','#5A5C72'],warm:['#FFE4D0','#FFB27A','#FF9447','#F9730C','#DC4F00','#D44A00'],dim:'#3A3C4D',done:'#A9D987',stuck:'#9496A8',tile:'#1C1D29',bg:'#14151F',hatch:'#14151F'}};
/* The body: which columns are filled on each row. A stepped circle, as in the family. */
const ROWS=[[4,5],[2,7],[1,8],[0,9],[0,9],[0,9],[0,9],[0,9],[1,8],[2,7]];
/* The mosaic: tone per pixel (0 deepest). A deeper band under the eyes reads as a cheek line, as in the family. */
const TONE=['....21....','..321232..','.43231123.','4342122134','3423312233','4231421123','3101200124','2000123412','.32103421.','..432342..'];
const G=10,CELL=4,O=4,BITE={x:41.2,y:41.2,r:10.8};
const EYES=[{x:15,y:23.4},{x:29,y:23.4}];
let uid=0;const f=n=>+n.toFixed(2);
const mix=(a,b,t)=>{const p=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)),A=p(a),B=p(b);return'#'+A.map((v,i)=>Math.round(v+(B[i]-v)*t).toString(16).padStart(2,'0')).join('')};
/* A friend's colour, shaded to sit in the mosaic at the pixel's own tone */
const shade=(c,t,dark)=>t<2?mix(c,dark?'#FFFFFF':'#000000',(2-t)*.16):mix(c,dark?'#14151F':'#FFFFFF',(t-2)*.17);
function cells(){const out=[];for(let r=0;r<G;r++)for(let c=ROWS[r][0];c<=ROWS[r][1];c++){
  const x=O+c*CELL+2,y=O+r*CELL+2;if(Math.hypot(x-BITE.x,y-BITE.y)<BITE.r) continue;
  out.push({r,c,x:O+c*CELL,y:O+r*CELL,t:+TONE[r][c]||0,a:(Math.atan2(x-24,-(y-24))*180/Math.PI+360)%360})}return out}
const CELLS=cells();
function svg(o){
  o=Object.assign({state:'idle',size:72,friends:6,yes:[]},o);
  const T=THEME[o.dark?'dark':'light'],st=o.state,bg=o.bg||T.bg,small=o.size<=28,id='hm'+(++uid);
  const n=Math.max(2,Math.min(9,o.friends)),step=360/n,yes=o.yes||[],allYes=yes.length>=n;
  let s='',px='';
  if(o.tile) s+=`<rect x="0" y="0" width="48" height="48" rx="12" fill="${o.tileFill||T.tile}"/>`;
  else if(o.halo) s+=`<circle cx="24" cy="24" r="24" fill="${bg}"/>`;
  CELLS.forEach((k,i)=>{
    const who=Math.floor(k.a/step)%n;let t=k.t,col=T.ramp[t],op=1,cls='px',inset=0,hatch=t>=3&&!small;
    if(st==='done'){t=(k.r+k.c)%2?1:2;col=T.ramp[t];hatch=false}                                    // pixels settle into two tones
    if(st==='choosing'){if(k.c>=5){t=Math.max(0,t-2);col=T.ramp[t]}else{op=.4;hatch=false}}       // pixels gather toward the pick
    if(yes[who]){col=shade(yes[who],t,o.dark);cls+=' yes';if(o.fresh===who)cls+=' new'}
    if(st==='needs'&&k.r>=1&&k.r<=3&&k.c>=5&&k.c<=8){col=T.warm[Math.min(5,t)];cls+=' warm'}       // a warm patch, top right
    if(st==='stuck'&&k.r>=5&&k.c<=4){col=T.dim;op=.85;cls+=' dimmed';hatch=false}                  // a dimmed patch
    if(st==='working'&&((k.r+k.c)===8||(k.r+k.c)===9)) cls+=' band';                               // the scan, held still for reduced motion
    if(st==='quiet'){if(who===o.open){inset=1.1;op=1}else{op=.38;hatch=false}}
    const d=st==='working'?(k.r+k.c)*90:st==='choosing'?(9-k.c)*40:(k.r*G+k.c)%7*45;
    px+=`<rect class="${cls}" style="--d:${d}ms" x="${f(k.x+inset)}" y="${f(k.y+inset)}" width="${f(CELL-inset*2+.04)}" height="${f(CELL-inset*2+.04)}" fill="${col}"${op<1?` opacity="${op}"`:''}${inset?` rx=".6"`:''}/>`;
    if(hatch&&!inset&&!(yes[who])) px+=`<rect x="${k.x}" y="${k.y}" width="4" height="4" fill="url(#${id}h)"${op<1?` opacity="${op}"`:''}/>`;
  });
  /* eyes: pill gaps cut through the mosaic. They look toward the pick, squint when done, go flat when stuck. */
  const ew=small?4.4:3.6,eh=st==='done'?5.2:st==='stuck'?3:st==='quiet'?6:small?10.5:9.6,ey=st==='done'?2.6:st==='stuck'?3.4:st==='quiet'?1.8:0,dx=st==='choosing'?2.2:st==='needs'?1.2:0,dy=st==='needs'?-1:0;
  const eyes=EYES.map(e=>`<rect class="eye" x="${f(e.x-ew/2+dx)}" y="${f(e.y-9.6/2+ey+dy)}" width="${ew}" height="${eh}" rx="${f(ew/2)}" fill="#000"/>`).join('');
  s+=`<defs><pattern id="${id}h" width="2" height="2" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width=".8" height="2" fill="${T.hatch}" opacity=".26"/></pattern>`+
     `<mask id="${id}m" maskUnits="userSpaceOnUse" x="0" y="0" width="48" height="48"><rect width="48" height="48" fill="#fff"/><g class="eyes">${eyes}</g></mask></defs>`;
  s+=`<g class="mosaic" mask="url(#${id}m)" shape-rendering="crispEdges">${px}</g>`;
  /* the badge in the bite: the group, a tick when done, a bar when stuck */
  const B=T.ramp[0],sw=small?3.4:2.3;
  if(st==='done') s+=`<path class="badge" d="M33.4 39.6l3.6 3.6l6.8-7.6" fill="none" stroke="${T.done}" stroke-width="${small?3.8:2.8}" stroke-linecap="round" stroke-linejoin="round"/>`;
  else if(st==='stuck') s+=`<path class="badge" d="M33.6 40h9.6" stroke="${T.stuck}" stroke-width="${small?3.8:2.8}" stroke-linecap="round"/>`;
  else if(small) s+=`<circle class="badge" cx="39.4" cy="40" r="2.8" fill="${st==='needs'?T.warm[1]:B}"/>`;
  else s+=`<g class="badge" fill="none" stroke="${st==='needs'?T.warm[1]:B}" stroke-width="${sw}" stroke-linecap="round"><circle cx="36" cy="35.6" r="1.6" fill="currentColor" stroke="none" style="color:${st==='needs'?T.warm[1]:B}" opacity=".7"/><path d="M32.6 42.8a3.4 3.4 0 0 1 5.6-2.6" opacity=".7"/><circle cx="41.2" cy="36.6" r="2" fill="${st==='needs'?T.warm[1]:B}" stroke="none"/><path d="M37.2 44.4a4 4 0 0 1 8 0"/></g>`;
  return `<svg class="asst host ${st}${o.live?' live':''}${allYes?' all':''}" xmlns="http://www.w3.org/2000/svg" width="${o.size}" height="${o.size}" viewBox="0 0 48 48" ${o.label?`role="img" aria-label="${o.label}"`:'aria-hidden="true"'}><g class="body">${s}</g></svg>`;
}
/* Any Indus agent, for comparison: same body, its family colour, the phone badge. */
function agent(family='blue',size=48,o={}){
  const R=FAMILY[family]||FAMILY.blue,id='ha'+(++uid);let px='';
  CELLS.forEach(k=>{px+=`<rect x="${k.x}" y="${k.y}" width="4.04" height="4.04" fill="${R[k.t]}"/>`;if(k.t>=3)px+=`<rect x="${k.x}" y="${k.y}" width="4" height="4" fill="url(#${id}h)"/>`});
  const eyes=EYES.map(e=>`<rect x="${e.x-1.8}" y="${e.y-4.8}" width="3.6" height="9.6" rx="1.8" fill="#000"/>`).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 48 48" aria-hidden="true">${o.tile?`<rect width="48" height="48" rx="12" fill="#F5F5F5"/>`:''}<defs><pattern id="${id}h" width="2" height="2" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width=".8" height="2" fill="#fff" opacity=".26"/></pattern><mask id="${id}m"><rect width="48" height="48" fill="#fff"/>${eyes}</mask></defs><g mask="url(#${id}m)" shape-rendering="crispEdges">${px}</g><path d="M34.6 36.2c-.6 2.8 1.6 6.4 5 7.4l1.6-1.8l2.4 1.6" fill="none" stroke="${R[0]}" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
}
/* Checklist status marks. Each has its own shape, so colour is never the only signal. */
const MARK_C={light:{line:'#8A8EA0',ink:'#1D1F33',working:'#4A5FD0',needs:'#B8480B',stuck:'#5B5F73',done:'#3B7320',on:'#fff'},dark:{line:'#8A8EA0',ink:'#E9E7F2',working:'#9DB2FF',needs:'#FFA45C',stuck:'#B4B7C6',done:'#A9D987',on:'#14151F'}};
function mark(state,size=24,dark=false){
  const c=MARK_C[dark?'dark':'light'],ring=(col,x='')=>`<circle cx="12" cy="12" r="9" fill="none" stroke="${col}" stroke-width="2" ${x}/>`,p=(d,col,x='')=>`<path d="${d}" fill="none" stroke="${col}" ${/stroke-width/.test(x)?'':'stroke-width="2"'} stroke-linecap="round" stroke-linejoin="round" ${x}/>`;
  const g={proposed:ring(c.line,'stroke-dasharray="3 4.07" stroke-linecap="round"'),
    claimed:ring(c.ink)+`<path d="M12 7.2a4.8 4.8 0 0 0 0 9.6Z" fill="${c.ink}"/>`,
    working:ring(c.line,'opacity=".35"')+p('M12 3a9 9 0 0 1 9 9',c.working,'class="arc" stroke-width="2.6"'),
    needs:`<circle cx="12" cy="12" r="10" fill="${c.needs}"/>`+p('M12 7v5.6',c.on,'stroke-width="2.4"')+`<circle cx="12" cy="16.6" r="1.4" fill="${c.on}"/>`,
    stuck:ring(c.stuck)+p('M8 12h8',c.stuck,'stroke-width="2.6"'),
    done:`<circle cx="12" cy="12" r="10" fill="${c.done}"/>`+p('M7.8 12.4l2.9 2.9l5.5-6.2',c.on,'stroke-width="2.3"'),
    reopened:p('M5 8.2A8 8 0 1 1 4 13',c.ink)+p('M4.4 4v4.6H9',c.ink)}[state];
  return `<svg class="mark ${state}" xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 24 24" aria-hidden="true">${g}</svg>`;
}
const api={svg,agent,mark,STATES,FAMILY,THEME,ROWS,TONE};
if(typeof module!=='undefined'&&module.exports) module.exports=api; else{root.Host=api;root.Rosette=api;root.Tiles=api}
})(typeof window!=='undefined'?window:globalThis);
