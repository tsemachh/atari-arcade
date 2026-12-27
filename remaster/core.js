/* Reads the original game while it runs: finds the emulator's picture (one colour number per pixel) in its memory and turns every frame into banks + objects. */
const LAND=210,LAND2=214,isLand=v=>v===LAND||v===LAND2,BLUE=132,BANK=32,PLANE=30,PITCH=464,W=352,H=160;let RIVER=BLUE;
function locateAll(h){const found=[];                       // the picture sits at a different address in every build, so look for its pattern
 for(let i=0;i<h.length-PITCH*200;i+=64){if(!isLand(h[i])||!isLand(h[i+PITCH])||!isLand(h[i+PITCH*2])||!isLand(h[i+1]))continue;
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
  const old=best?now-best.at:1e9;if(old>120&&now-live.scan>(best?450:300)){live.scan=now;for(const t of locateAll(h))if(!live.list.some(q=>q.t===t))live.list.push({t,s:live.sum(h,t),at:best?now-1000:now});}
  return best?best.t:-1;}};
function frame(h,top){
 // the river flashes in other colours when a bridge blows up: take whichever colour fills the water
 {const n=new Uint16Array(256);for(let y=8;y<H;y+=6)for(let x=0;x<W;x+=4)n[h[top+y*PITCH+x]]++;let b=BLUE;for(let v=33;v<256;v++)if(!isLand(v)&&n[v]>n[b])b=v;RIVER=n[b]>120?b:BLUE;}
 const L=new Int16Array(H),R=new Int16Array(H),IL=new Int16Array(H).fill(-1),IR=new Int16Array(H).fill(-1),road=new Uint8Array(H),g=(x,y)=>h[top+y*PITCH+x];
 for(let y=0;y<H;y++){let l=-1,r=-1;
  // water span: from the first bank pixel's inner edge to the last one's
  let best=0,runs=[],s=-1,gap=0;for(let x=0;x<=W;x++){const v=x<W?g(x,y):LAND,wet=!isLand(v)&&v!==BANK;if(wet){if(s<0)s=x;}else if(s>=0){runs.push([s,x]);s=-1;}}
  runs=runs.filter(([a,b])=>{let n=0;for(let x=a;x<b;x++)if(g(x,y)===RIVER)n++;return b-a>=22&&n>=12&&(g(a-1,y)===BANK||g(b,y)===BANK);});
  if(runs.length){l=runs[0][0];r=runs[runs.length-1][1];if(runs.length>1){let w=0;for(let k=1;k<runs.length;k++){const q=runs[k][0]-runs[k-1][1];if(q>w){w=q;IL[y]=runs[k-1][1];IR[y]=runs[k][0];}}}}
  L[y]=l;R[y]=r;let gr=0;for(let x=0;x<40;x++){const v=g(x,y);if(v>0&&v<16||v>16&&v<30)gr++;}road[y]=gr>30?1:0;}
 // objects: blobs of any other colour between the banks
 const seen=new Uint8Array(W*H),obj=[];
 for(let y=0;y<H;y++){if(L[y]<0)continue;for(let x=L[y];x<R[y];x++){const v=g(x,y);if(v===RIVER||v===BANK||isLand(v)||seen[y*W+x])continue;
  const st=[[x,y]],c={};let x0=x,x1=x,y0=y,y1=y,n=0;seen[y*W+x]=1;
  while(st.length){const[a,b]=st.pop(),q=g(a,b);c[q]=(c[q]||0)+1;n++;if(a<x0)x0=a;if(a>x1)x1=a;if(b<y0)y0=b;if(b>y1)y1=b;
   for(let dy=-2;dy<=2;dy++)for(let dx=-3;dx<=3;dx++){const X=a+dx,Y=b+dy;if(Y<0||Y>=H||X<0||X>=W||seen[Y*W+X]||L[Y]<0||X<L[Y]||X>=R[Y])continue;const u=g(X,Y);if(u===RIVER||u===BANK||isLand(u)||(u===PLANE)!==(v===PLANE))continue;seen[Y*W+X]=1;st.push([X,Y]);}}
  if(n>=3)obj.push({x0,x1:x1+1,y0,y1:y1+1,n,c});}}
 const tone=new Uint8Array(H),hills=[];for(let y=0;y<H;y++){let a=0;for(let x=0;x<W;x+=7)if(g(x,y)===LAND2)a++;tone[y]=a>3?1:0;}
 const s2=new Uint8Array(W*H);for(let y=1;y<H-1;y++){if(road[y])continue;for(let x=0;x<W;x++){if(L[y]>=0&&x>L[y]-14&&x<R[y]+14&&!(IL[y]>=0&&x>IL[y]+14&&x<IR[y]-14))continue;const v=g(x,y);if(isLand(v)||s2[y*W+x])continue;
  const st=[[x,y]];let x0=x,x1=x,y0=y,y1=y,n=0;s2[y*W+x]=1;const cc={};while(st.length&&n<1500){const[a,b]=st.pop();n++;const u=g(a,b);cc[u]=(cc[u]||0)+1;if(a<x0)x0=a;if(a>x1)x1=a;if(b<y0)y0=b;if(b>y1)y1=b;for(const[dx,dy]of[[1,0],[-1,0],[0,1],[0,-1],[2,0],[-2,0]]){const X=a+dx,Y=b+dy;if(X<0||X>=W||Y<0||Y>=H||s2[Y*W+X]||road[Y]||isLand(g(X,Y)))continue;s2[Y*W+X]=1;st.push([X,Y]);}}
  if((cc[156]||0)>8){obj.push({x0,x1:x1+1,y0,y1:y1+1,n,c:cc});continue;}
  if(n>40&&x1-x0<110&&y1<H-2)hills.push({x0,x1,y0,y1});}}
 // tanks: black on the road
 const tanks=[];for(let y=0;y<H;y++)if(road[y]){let a=-1,b=-1,n=0;for(let x=0;x<W;x++)if(g(x,y)===0&&!(x>=L[y]&&x<R[y]&&L[y]>=0)){n++;if(a<0)a=x;b=x;}if(n>5&&b-a<40){const q=tanks[tanks.length-1];if(q&&y-q.y1<4){q.y1=y;q.x0=Math.min(q.x0,a);q.x1=Math.max(q.x1,b);}else tanks.push({x0:a,x1:b,y0:y,y1:y});}}
 return{flash:RIVER!==BLUE,L,R,IL,IR,road,obj,tone,hills,tanks:tanks.filter(q=>q.y1-q.y0>3)};}
const isPlane=o=>o.c[PLANE]>o.n*.8&&o.x1-o.x0>8&&o.y0>130,isShot=o=>o.c[PLANE]>o.n*.8&&o.x1-o.x0<=4;
/* a simple pilot, for testing: aims for clear water ahead and fires at what is in line */
function pilot(f,mem){const pl=f.obj.find(isPlane);if(!pl)return[0,1];const px=(pl.x0+pl.x1)/2,cost=new Float32Array(W);
 for(let x=0;x<W;x++){let c=Math.abs(x-px)*.02;for(let y=pl.y1-1;y>pl.y0-75&&y>=0;y--){const k=1+(75-(pl.y0-y))/20;if(f.L[y]>=0&&(x<f.L[y]+12||x>f.R[y]-12))c+=k*2;if(f.IL[y]>=0&&x>f.IL[y]-12&&x<f.IR[y]+12)c+=k*2;}
  for(const o of f.obj){if(isPlane(o)||isShot(o)||o.c[72]>10)continue;if(o.y1>pl.y0-45&&o.y0<pl.y1&&x>o.x0-13&&x<o.x1+13)c+=60;}cost[x]=c;}
 let b=px|0;for(let x=0;x<W;x++)if(cost[x]<cost[b]-.5)b=x;const d=b-px;return[(d<-2?1:d>2?2:0)|(mem.up?4:0),1];}
const FULL={ship:[32,8],heli:[16,10],fuel:[14,24],jet:[16,6],balloon:[16,20]};
function kindOf(o){const c=o.c,s=(...a)=>a.reduce((t,k)=>t+(c[k]||0),0),n=o.n-(c[PLANE]||0),w=o.x1-o.x0;if(c[6]||c[18]||c[20]||c[28]||w>70||n<3)return null;
 if(s(72,12)>n*.7&&s(72))return'fuel';if(s(156,140,172)>n*.6&&o.y1-o.y0<=9)return'jet';if(s(176,42,128)>n*.7&&s(176,42))return'heli';if(s(50,168,0)>n*.8&&(s(50)||n>7))return'ship';
 if(w<=18&&(s(34)>n*.6||Object.keys(c).length>=5))return'balloon';return null;}
/* one entry per real thing: joins pieces split by a missile or the plane, cuts two ships that touch, marks explosions (sparse dots) */
function things(f){const out=[];
 for(const o of f.obj){if(isPlane(o)||isShot(o))continue;const k=kindOf(o);if(!k)continue;const[W0,H0]=FULL[k];
  if(o.x1-o.x0>W0*1.35&&o.n>W0*H0*.6){const q={...o,k,n:o.n/2};out.push({...q,x1:o.x0+W0},{...q,x0:o.x1-W0});continue;}
  const m=out.find(q=>q.k===k&&Math.max(q.x1,o.x1)-Math.min(q.x0,o.x0)<=W0+3&&Math.max(q.y1,o.y1)-Math.min(q.y0,o.y0)<=H0+3);
  if(m){m.x0=Math.min(m.x0,o.x0);m.x1=Math.max(m.x1,o.x1);m.y0=Math.min(m.y0,o.y0);m.y1=Math.max(m.y1,o.y1);m.n+=o.n;}else out.push({...o,k});}
 for(const q of out){const[W0,H0]=FULL[q.k],h=q.y1-q.y0;q.blast=q.n/((q.x1-q.x0)*h)<.42&&h>2;q.x=(q.x0+q.x1)/2;q.y=q.y0<=0&&h<H0?q.y1-H0/2:q.y1>=H&&h<H0?q.y0+H0/2:(q.y0+q.y1)/2;q.part=q.x1-q.x0<W0*.7;}
 return out;}
/* the panel under the river: score, best, bridge, fuel, planes left */
const FONT={'.####.##..####..####..####..##.####.':0,'..##...###....##....##....##..######':1,'.####.##..##...##...##...##...######':2,'######...##...##.....##.##..##.####.':3,'...##...###..####.##.##.######...##.':4,'########....#####.....####..##.####.':5,'.####.##....#####.##..####..##.####.':6,'######....##...##...##...##...##...':7,'.####.##..##.####.##..####..##.####.':8,'.####.##..##.#####....##...##..###..':9};
FONT['######....##...##...##...##...##...'.padEnd(36,'.')]=7;FONT['######....##...##...##...##....##...']=7;
function digits(h,top,row,x0,x1,col){let v=0,any=false;for(let x=x0;x+12<=x1;x+=16){let k='';for(let y=0;y<6;y++)for(let i=0;i<6;i++)k+=h[top+(row+y)*PITCH+x+i*2]===col?'#':'.';if(k in FONT){v=v*10+FONT[k];any=true;}}return any?v:-1;}
function panel(h,top){const g=(x,y)=>h[top+y*PITCH+x];if(g(3,163)!==6)return null;let fx=-1;for(let x=92;x<168&&fx<0;x+=2)if(g(x,187)===PLANE&&g(x,189)===PLANE)fx=x;let n=0;for(let x=170,on=0;x<290;x+=2){const p=g(x,188)===PLANE;if(p&&!on)n++;on=p;}
 return{score:digits(h,top,167,58,152,PLANE),best:digits(h,top,167,202,312,0),bridge:digits(h,top,179,266,312,PLANE),fuel:fx<0?-1:Math.max(0,Math.min(1,(fx-98)/(158-98))),lives:n};}
if(typeof module!=='undefined')module.exports={things,panel,locate,frame,pilot,isPlane,isShot};
