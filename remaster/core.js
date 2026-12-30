/* Reads the original game while it runs: finds the emulator's picture (one colour number per pixel) in its memory and turns every frame into banks + objects. */
const LAND=210,LAND2=214,isLand=v=>v===LAND||v===LAND2,BLUE=132,BANK=32,PLANE=30,PITCH=464,W=352,H=160;let RIVER=BLUE;
function locateAll(h,from=0,to=h.length){const found=[];                       // the picture sits at a different address in every build, so look for its pattern
 for(let i=from;i<Math.min(to,h.length-PITCH*200);i+=64){if(!isLand(h[i])||!isLand(h[i+PITCH])||!isLand(h[i+PITCH*2])||!isLand(h[i+1]))continue;
  let a=i;while(isLand(h[a-1]))a--; if(i-a>300)continue;
  let river=0,edge=0;for(let k=0;k<W;k++){const v=h[a+k];if(v===RIVER)river++;else if(v===BANK)edge++;}
  if(river<20||edge<4||h[a+W-1]===0)continue;
  // climb to the first row of the picture, then check the grey panel starts 160 rows below it
  let t=a;for(let k=0;k<170&&(isLand(h[t-PITCH])||h[t-PITCH]===BANK||h[t-PITCH]===0)&&h[t-PITCH-1]===h[t-1];k++)t-=PITCH;
  for(let y=100;y<=175;y++)if(h[a+y*PITCH+3]===6&&h[a+y*PITCH+9]===6&&h[a+(y+4)*PITCH+3]===6&&h[a+(y+20)*PITCH+3]===6&&h[a+(y+26)*PITCH+3]===6){const top=a+(y-1-H)*PITCH;if(h[top-1]===0&&h[top-PITCH+90]===0&&h[top-PITCH+170]===0&&isLand(h[top])&&h[top+W+8]===0&&h[top+PITCH*90-1]===0){if(!found.includes(top))found.push(top);i=top+PITCH*170-(top%64);break;}}
 }return found;}
const locate=h=>locateAll(h)[0]??-1;
/* The emulator keeps several pictures and changes which one it draws into, so an old one can stay behind, frozen.
   Follow every copy and use the one that changed last. */
const live={list:[],scan:-1e9,still:0,
 sum(h,t){let s=0;for(let y=1;y<214;y+=3)for(let x=(y*5)%11;x<W;x+=11)s=(s*31+h[t+y*PITCH+x])|0;return s;},
 valid:(h,t)=>h[t+PITCH*161+3]===6&&h[t+PITCH*180+3]===6&&h[t-1]===0,
 find(h,now){let best=null;live.list=live.list.filter(q=>live.valid(h,q.t));for(const q of live.list){const s=live.sum(h,q.t);if(s!==q.s){q.s=s;q.at=now;}if(!best||q.at>best.at)best=q;}
  const old=best?now-best.at:1e9;if(old>200&&now-live.scan>(best?900:300)){live.scan=now;const near=best&&(live.k=(live.k||0)+1)%5,M=3e6;   // usually only look around the known ones: the whole memory takes long on a phone
   for(const t of near?locateAll(h,Math.max(0,best.t-M),best.t+M):locateAll(h))if(!live.list.some(q=>q.t===t))live.list.push({t,s:live.sum(h,t),at:best?now-1000:now});}
  live.fresh=!!best&&(best.at===now||best.t!==live.last);live.last=best?.t;return best?best.t:-1;}};
/* reads one picture. Runs 50 times a second next to the emulator, so it only looks again at what can have changed */
const P=new Uint8Array(W*H),CL=new Uint8Array(256),seen=new Uint8Array(W*H),STK=new Int32Array(W*H),OTHER=3;   // CL: 0 river, 1 bank, 2 land, 3 anything else
/* Wide water between banks is the river. Thin water may be a narrow channel, or the blue on a mountain: it only counts
   where it continues the river of a neighbouring row (hint row j of g), and not on the island there. */
function scanRow(f,y,g=null,j=0){let o=y*W,s=-1,l=-1,r=-1,pe=-1,gapw=0,il=-1,ir=-1,riv=0;const hl=g?g.L[j]:-1,hr=g?g.R[j]:-1,hi=g?g.IL[j]:-1,hj=g?g.IR[j]:-1;
 for(let x=0;x<=W;x++){const k=x<W?CL[P[o+x]]:2;if(k===0||k===3){if(s<0){s=x;riv=0;}if(k===0)riv++;}
  else if(s>=0){const w=x-s,ed=s>0&&CL[P[o+s-1]]===1;if(w>=22&&riv>=12&&(ed||k===1)||hl>=0&&w>=6&&riv>=4&&ed&&k===1&&s<hr+2&&x>hl-2&&!(hi>=0&&s>=hi&&x<=hj)){if(l<0)l=s;else if(s-pe>gapw){gapw=s-pe;il=pe;ir=s;}r=pe=x;}s=-1;}}
 f.L[y]=l;f.R[y]=r;f.IL[y]=il;f.IR[y]=ir;let gr=0,t=0;for(let x=0;x<40;x++){const v=P[o+x];if(v>0&&v<30&&v!==16)gr++;}f.road[y]=gr>30?1:0;for(let x=0;x<W;x+=7)if(P[o+x]===LAND2)t++;f.tone[y]=t>3?1:0;}
const fresh=()=>({L:new Int16Array(H),R:new Int16Array(H),IL:new Int16Array(H),IR:new Int16Array(H),road:new Uint8Array(H),tone:new Uint8Array(H),n:0});
let FA=fresh(),FB=fresh();const probe=fresh(),PY=[];for(let y=13;y<H;y+=6)PY.push(y);
function scanAll(f){let any=false;for(let y=0;y<H;y++){scanRow(f,y);if(f.L[y]>=0)any=true;}
 if(!any){for(let y=H-1;y>100&&!any;y--)for(let x=0;x<W;x++)if(P[y*W+x]===PLANE){const g={L:[x-2],R:[x+8],IL:[-1],IR:[-1]};scanRow(f,y,g,0);any=f.L[y]>=0;break;}}
 for(let y=H-2;y>=0;y--)if(f.L[y]<0&&f.L[y+1]>=0)scanRow(f,y,f,y+1);for(let y=1;y<H;y++)if(f.L[y]<0&&f.L[y-1]>=0)scanRow(f,y,f,y-1);}
function frame(h,top,prev,hillsToo=true){
 for(let y=0;y<H;y++)P.set(h.subarray(top+y*PITCH,top+y*PITCH+W),y*W);
 // the river flashes in other colours when a bridge blows up: take whichever colour fills the water
 {const n=new Uint16Array(256);for(let y=8;y<H;y+=6)for(let x=0;x<W;x+=4)n[P[y*W+x]]++;let b=BLUE;for(let v=33;v<256;v++)if(!isLand(v)&&n[v]>n[b])b=v;const r=n[b]>120?b:BLUE;if(r!==RIVER||!CL[1]){RIVER=r;CL.fill(OTHER);CL[RIVER]=0;CL[BANK]=1;CL[LAND]=CL[LAND2]=2;}}
 const f=FA===prev?FB:FA;f.shift=-1;f.n=(prev?.n||0)+1;
 // how far did it scroll? a few rows are enough to tell; the others are the old ones, moved
 if(prev){let best=1e9,s=0,lost=0;for(const y of PY){scanRow(probe,y,prev,y);if((probe.L[y]<0)!==(prev.L[y]<0))lost++;}
  for(let k=0;k<=12;k++){let e=0,n=0;for(const y of PY){const a=prev.L[y-k],b=probe.L[y],c=prev.R[y-k],d=probe.R[y];if(a<0||b<0)continue;e+=Math.min(12,Math.abs(a-b))+Math.min(12,Math.abs(c-d));n++;}e/=Math.max(1,n);if(n>3&&e<best-.02){best=e;s=k;}}
  if(best<=5){f.shift=s;if(lost<4&&f.n%25){for(const k of['L','R','IL','IR','road','tone'])f[k].set(prev[k].subarray(0,H-s),s);for(let y=H-1;y>=0;y--)if(y<s+2||f.L[y]<0||f.road[y])scanRow(f,y,y<H-1?f:null,y+1);}else scanAll(f);}
  else scanAll(f);
 }else scanAll(f);
 const{L,R,IL,IR,road}=f,obj=[],hills=[];seen.fill(0);
 // objects: blobs of any other colour between the banks
 for(let y=0;y<H;y++){if(L[y]<0)continue;const o=y*W,e=R[y];for(let x=L[y];x<e;x++){const v=P[o+x];if(CL[v]!==OTHER||seen[o+x])continue;
  let sp=0,x0=x,x1=x,y0=y,y1=y,n=0,sx=0;const c={},pl=v===PLANE;STK[sp++]=o+x;seen[o+x]=1;
  while(sp){const i=STK[--sp],b=i/W|0,a=i-b*W,q=P[i];c[q]=(c[q]||0)+1;n++;if(!pl&&q!==PLANE)sx+=a;if(a<x0)x0=a;if(a>x1)x1=a;if(b<y0)y0=b;if(b>y1)y1=b;
   for(let Y=b>1?b-2:0;Y<=b+2&&Y<H;Y++){const lo=Math.max(a-3,L[Y]),hi=Math.min(a+3,R[Y]-1);if(L[Y]<0)continue;for(let X=lo;X<=hi;X++){const j=Y*W+X,u=P[j];if(CL[u]===OTHER&&!seen[j]&&(u===PLANE)===pl){seen[j]=1;STK[sp++]=j;}}}}
  if(n>=3)obj.push({x0,x1:x1+1,y0,y1:y1+1,n,c,sx});}}
 // hills stand still, so now and then is enough
 // (jets fly over the land too, and those are looked for every time)
 for(let y=1;y<H-1;y++){if(road[y])continue;const o=y*W;for(let x=0;x<W;x++){if(!hillsToo&&P[o+x]!==156)continue;if(L[y]>=0&&x>L[y]-(P[o+x]===156?1:14)&&x<R[y]+(P[o+x]===156?1:14)&&!(IL[y]>=0&&x>IL[y]+14&&x<IR[y]-14))continue;if(CL[P[o+x]]===2||seen[o+x])continue;
  let sp=0,x0=x,x1=x,y0=y,y1=y,n=0;const c={};STK[sp++]=o+x;seen[o+x]=1;
  while(sp&&n<1500){const i=STK[--sp],b=i/W|0,a=i-b*W,u=P[i];c[u]=(c[u]||0)+1;n++;if(a<x0)x0=a;if(a>x1)x1=a;if(b<y0)y0=b;if(b>y1)y1=b;
   for(let k=0;k<6;k++){const X=a+[1,-1,0,0,2,-2][k],Y=b+[0,0,1,-1,0,0][k];if(X<0||X>=W||Y<0||Y>=H||road[Y])continue;const j=Y*W+X;if(!seen[j]&&CL[P[j]]!==2){seen[j]=1;STK[sp++]=j;}}}
  if((c[156]||0)>8){obj.push({x0,x1:x1+1,y0,y1:y1+1,n,c});continue;}
  if(n>40&&x1-x0<110&&y1<H-2)hills.push({x0,x1,y0,y1,c});}}
 // tanks: black on the road
 const tanks=[];for(let y=0;y<H;y++)if(road[y]){let a=-1,b=-1,n=0;for(let x=0;x<W;x++)if(P[y*W+x]===0&&!(x>=L[y]&&x<R[y]&&L[y]>=0)){n++;if(a<0)a=x;b=x;}if(n>5&&b-a<40){const q=tanks[tanks.length-1];if(q&&y-q.y1<4){q.y1=y;q.x0=Math.min(q.x0,a);q.x1=Math.max(q.x1,b);}else tanks.push({x0:a,x1:b,y0:y,y1:y});}}
 f.flash=RIVER!==BLUE;f.obj=obj;f.hills=hills;f.tanks=tanks.filter(q=>q.y1-q.y0>3);f.hillsToo=hillsToo;return f;}
const isPlane=o=>o.c[PLANE]>o.n*.8&&o.n>42&&o.x1-o.x0>8&&o.y0>130,isShot=o=>o.c[PLANE]>o.n*.8&&o.x1-o.x0<=4;
/* a simple pilot, for testing: aims for clear water ahead and fires at what is in line */
function pilot(f,mem){const pl=f.obj.find(isPlane);if(!pl)return[0,1];const px=(pl.x0+pl.x1)/2,cost=new Float32Array(W);
 for(let x=0;x<W;x++){let c=Math.abs(x-px)*.02;for(let y=pl.y1-1;y>pl.y0-75&&y>=0;y--){const k=1+(75-(pl.y0-y))/20;if(f.L[y]>=0&&(x<f.L[y]+12||x>f.R[y]-12))c+=k*2;if(f.IL[y]>=0&&x>f.IL[y]-12&&x<f.IR[y]+12)c+=k*2;}
  for(const o of f.obj){if(isPlane(o)||isShot(o)||o.c[72]>10)continue;if(o.y1>pl.y0-45&&o.y0<pl.y1&&x>o.x0-13&&x<o.x1+13)c+=60;}cost[x]=c;}
 let b=px|0;for(let x=0;x<W;x++)if(cost[x]<cost[b]-.5)b=x;const d=b-px;return[(d<-2?1:d>2?2:0)|(mem.up?4:0),1];}
const FULL={ship:[32,8],heli:[16,10],fuel:[14,24],jet:[16,6],balloon:[16,20]};
function kindOf(o){const c=o.c,s=(...a)=>a.reduce((t,k)=>t+(c[k]||0),0),n=o.n-(c[PLANE]||0),w=o.x1-o.x0;if(c[6]||c[18]||c[20]||c[28]||w>70||n<3)return null;
 if(s(72,12)>n*.7&&s(72))return'fuel';if(s(156,140,172)>n*.6&&o.y1-o.y0<=9)return'jet';if(s(176,42,128)>n*.7&&s(176,42))return'heli';if(s(50,168,0)>n*.8&&s(50))return'ship';
 if(w<=18&&(s(34)>n*.6||Object.keys(c).length>=5))return'balloon';return null;}
/* one entry per real thing: joins pieces split by a missile or the plane, cuts two ships that touch, marks explosions (sparse dots) */
function things(f){const out=[];
 for(const o of f.obj){if(isPlane(o)||isShot(o))continue;const k=kindOf(o);if(!k)continue;if(k==='ship'&&(f.road[o.y0]||f.road[o.y1-1]))continue;   // that is the bridge, or the tank on it
  const[W0,H0]=FULL[k];
  if(o.x1-o.x0>W0*1.35&&o.n>W0*H0*.6){const q={...o,k,n:o.n/2};out.push({...q,x1:o.x0+W0},{...q,x0:o.x1-W0});continue;}
  const m=out.find(q=>q.k===k&&Math.max(q.x1,o.x1)-Math.min(q.x0,o.x0)<=W0+3&&Math.max(q.y1,o.y1)-Math.min(q.y0,o.y0)<=H0+3);
  if(m){m.x0=Math.min(m.x0,o.x0);m.x1=Math.max(m.x1,o.x1);m.y0=Math.min(m.y0,o.y0);m.y1=Math.max(m.y1,o.y1);m.n+=o.n;m.one=false;}else out.push({...o,k,one:true});}
 for(const q of out){const[W0,H0]=FULL[q.k],h=q.y1-q.y0;q.blast=q.n/((q.x1-q.x0)*h)<.42&&h>2;q.x=(q.x0+q.x1)/2;q.y=q.y0<=0&&h<H0?q.y1-H0/2:q.y1>=H&&h<H0?q.y0+H0/2:(q.y0+q.y1)/2;q.part=q.x1-q.x0<W0*.7;
  // which way it points, from the drawing itself: a helicopter is heavier in front, a ship and a jet behind
  q.face=0;if(!q.blast&&q.sx&&q.one&&q.x1-q.x0===W0&&h===H0&&q.k!=='fuel'&&q.k!=='balloon'){const m=q.sx/q.n-(q.x0+q.x1-1)/2;if(Math.abs(m)>.15)q.face=Math.sign(m)*(q.k==='heli'?1:-1);}}
 return out;}

/* The game's own notes. The Atari's 64K sits somewhere in the emulator's memory; where is found once, by looking for the
   game's code at its own addresses. Then: $57 plane, $501 ten objects from the top down, $50C what they were before they
   blew up, $517 where they are, $09 which of the eight games is chosen, $6A planes left, $75 zero on the title screen. Only right for this version of the game, so it is checked against the picture all the time. */
const ram={base:-1,on:false,want:true,seg:null,at:-1e9,ok:0,bad:0,plane:-1,t:new Uint8Array(10),o:new Uint8Array(10),x:new Uint8Array(10),nx:null,tank:null,shell:null,bolt:null,
 K:{7:['jet',-80],8:['heli',-80],9:['heli',-80],10:['heli',-80],11:['heli',-80],12:['balloon',-80],13:['ship',-72],15:['fuel',-81]},
 load(d){let i=0,b=null;while(i+4<=d.length){if(d[i]===255&&d[i+1]===255){i+=2;continue;}const s=d[i]|d[i+1]<<8,e=d[i+2]|d[i+3]<<8;if(e<s)break;if(!b||e-s>b.b.length)b={s,b:d.subarray(i+4,i+5+e-s)};i+=5+e-s;}ram.seg=b;},
 /* parts of the game's code that stay where they were loaded; the file itself is in memory too, and there everything matches */
 is(h,b){const g=ram.seg;if(b<0||b+65536>h.length)return false;let n=0,m=0,o=0,t=0;for(let q=12288;q<20480;q+=512){n++;let k=0;while(k<24&&h[b+g.s+q+k]===g.b[q+k])k++;if(k===24)m++;}for(let q=1024;q<11000;q+=97){t++;if(h[b+g.s+q]===g.b[q])o++;}return m>n*.8&&o<t*.9;},
 /* a slice of the memory at a time, so that the page never stops for it; the place it was in last time comes first */
 find(h){const g=ram.seg;if(ram.hint===undefined){let v=0;try{v=+localStorage.getItem('rrr-base')||0;}catch{}ram.hint=0;for(const b of[v,19704608])if(ram.is(h,b))return b;ram.from=0;}
  const Q=[12800,16384,20224][(ram.pass|0)%3],w=g.b.subarray(Q,Q+24),end=Math.min(h.length,ram.from+3e6),s=h.subarray(ram.from,Math.min(h.length,end+24));let i=-1;
  while((i=s.indexOf(w[0],i+1))>=0){let k=1;while(k<24&&s[i+k]===w[k])k++;if(k===24){const b=ram.from+i-Q-g.s;if(ram.is(h,b)){try{localStorage.setItem('rrr-base',b);}catch{}return b;}}}
  ram.from=end;if(end>=h.length){ram.from=0;ram.pass=(ram.pass|0)+1;}return-1;},
 peek(h,a){return ram.base<0?-1:h[ram.base+a];},
 /* call once for every new picture. The picture is one step older than the memory, so what was read last time belongs to it */
 step(h,f,now){if(!ram.seg)return ram.on=false;if(ram.base<0){ram.base=ram.find(h);ram.nx=null;if(ram.base<0)return false;}
  const B=ram.base,n=ram.nx;if(n){ram.plane=2*n[0]-79;ram.t.set(n.subarray(1,11));ram.o.set(n.subarray(11,21));ram.x.set(n.subarray(21,31));
   // the tank (on the bank or the bridge), its shell (flying, then bursting) and the helicopter's shot are kept apart from the ten
   const on=y=>y>-6&&y<H+6;ram.tank=n[33]&&n[31]>=4&&on(n[32]-22)?{x:2*n[34]-80.5,y:n[32]-22}:null;
   ram.shell=n[35]>0&&n[35]<6&&on(n[37]-18.5)?{x:2*n[36]-80.5,y:n[37]-18.5,burst:n[35]>1}:null;ram.bolt=n[38]&&on(n[39]-28)?{x:2*n[38]-84.5,y:n[39]-28}:null;}
  const m=ram.nx=new Uint8Array(40);[0x38,0x3A,0x3E,0x39,0x3B,0x3C,0x40,0xC1,0xC2].forEach((a,i)=>m[31+i]=h[B+a]);m[0]=h[B+0x57];m.set(h.subarray(B+0x501,B+0x50B),1);m.set(h.subarray(B+0x50C,B+0x516),11);m.set(h.subarray(B+0x517,B+0x521),21);if(!n)return false;
  const p=f.obj.find(isPlane);if(p){const d=Math.abs((p.x0+p.x1)/2-ram.plane);if(d<=5){ram.ok++;ram.bad=0;}else if(++ram.bad>25){ram.ok=ram.bad=0;if(!ram.is(h,ram.base)){ram.base=-1;ram.hint=undefined;}return ram.on=false;}}
  return ram.on=ram.want&&ram.ok>10&&ram.bad<5;},
 /* the slot that holds this thing: {live, x} or null. Lower slots first: a new one at the top starts as a copy of its neighbour */
 slot(k,x,tol,only){let b=null;for(let j=9;j>=0;j--){const v=ram.t[j],c=ram.K[v]||((v===0||v>1&&v<7)&&ram.K[ram.o[j]]);if(!c||c[0]!==k||only!==undefined&&only!==!!ram.K[v])continue;const X=2*ram.x[j]+c[1],d=Math.abs(X-x);if(d<=tol&&(!b||d<b.d-3))b={j,live:!!ram.K[v],x:X,d};}return b;},
 /* puts the picture's things right */
 fix(list){const used=new Map,out=[];for(const q of list){const[W0,H0]=FULL[q.k],tol=q.part||q.blast?W0:8,s=ram.slot(q.k,q.x,tol,!q.blast)||ram.slot(q.k,q.x,tol);   // two of a kind can stand in one column: the one that agrees with the picture comes first
  if(!s){out.push(q);continue;}
   const u=used.get(s.j);if(u&&Math.abs(u.y-q.y)<H0*1.5)continue;used.set(s.j,q);
   if(s.live){q.blast=false;q.part=false;q.x=s.x;if(q.k==='heli')q.gun=ram.t[s.j]>9;}else q.blast=true;out.push(q);}return out;}};
/* the panel under the river: score, best, bridge, fuel, planes left */
const FONT={'.####.##..####..####..####..##.####.':0,'..##...###....##....##....##..######':1,'.####.##..##...##...##...##...######':2,'######...##...##.....##.##..##.####.':3,'...##...###..####.##.##.######...##.':4,'########....#####.....####..##.####.':5,'.####.##....#####.##..####..##.####.':6,'######....##...##...##...##...##...':7,'.####.##..##.####.##..####..##.####.':8,'.####.##..##.#####....##...##..###..':9};
FONT['######....##...##...##...##...##...'.padEnd(36,'.')]=7;FONT['######....##...##...##...##....##...']=7;
function digits(h,top,row,x0,x1,col){let v=0,any=false;for(let x=x0;x+12<=x1;x+=16){let k='';for(let y=0;y<6;y++)for(let i=0;i<6;i++)k+=h[top+(row+y)*PITCH+x+i*2]===col?'#':'.';if(k in FONT){v=v*10+FONT[k];any=true;}}return any?v:-1;}
function panel(h,top){const g=(x,y)=>h[top+y*PITCH+x];if(g(3,163)!==6)return null;let fx=-1;for(let x=92;x<168&&fx<0;x+=2)if(g(x,187)===PLANE&&g(x,189)===PLANE)fx=x;let n=0;for(let x=170,on=0;x<290;x+=2){const p=g(x,188)===PLANE;if(p&&!on)n++;on=p;}
 return{score:digits(h,top,167,58,152,PLANE),best:digits(h,top,167,202,312,0),bridge:digits(h,top,179,266,312,PLANE),fuel:fx<0?-1:Math.max(0,Math.min(1,(fx-98)/(158-98))),lives:n};}
if(typeof module!=='undefined')module.exports={ram,things,panel,locate,frame,pilot,isPlane,isShot};
