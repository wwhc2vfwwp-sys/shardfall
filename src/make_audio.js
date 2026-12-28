// Shardfall: original score and sound effects, rendered from scratch (no samples).
// Usage: node make_audio.js <wav output folder>
const fs=require('fs'),path=require('path'),SR=44100,{PI,sin,cos,exp,pow,abs,min,max,random,floor,sqrt,tanh}=Math,TAU=PI*2,out=process.argv[2];
let sd=11;const rn=()=>{sd=(sd*16807)%2147483647;return sd/2147483647},nz=()=>rn()*2-1;
const buf=s=>new Float32Array(floor(s*SR));
function wav(name,chs){const n=chs[0].length,c=chs.length,b=Buffer.alloc(44+n*c*2);b.write('RIFF',0);b.writeUInt32LE(36+n*c*2,4);b.write('WAVEfmt ',8);b.writeUInt32LE(16,16);b.writeUInt16LE(1,20);b.writeUInt16LE(c,22);b.writeUInt32LE(SR,24);b.writeUInt32LE(SR*c*2,28);b.writeUInt16LE(c*2,32);b.writeUInt16LE(16,34);b.write('data',36);b.writeUInt32LE(n*c*2,40);for(let i=0;i<n;i++)for(let k=0;k<c;k++)b.writeInt16LE(max(-32767,min(32767,Math.round(chs[k][i]*32767))),44+(i*c+k)*2);fs.writeFileSync(path.join(out,name+'.wav'),b)}
// RBJ filters; f may be a function of time
function filt(x,type,f,q=.7){let a=0,b=0,c=0,d=0,b0,b1,b2,a1,a2;const fn=typeof f=='function';for(let i=0;i<x.length;i++){if(i%32==0&&(fn||i==0)){const w=TAU*min(SR*.45,max(15,fn?f(i/SR):f))/SR,al=sin(w)/(2*q),cw=cos(w),a0=1+al;if(type=='lp'){b0=b2=(1-cw)/2;b1=1-cw}else if(type=='hp'){b0=b2=(1+cw)/2;b1=-1-cw}else{b0=al;b1=0;b2=-al}b0/=a0;b1/=a0;b2/=a0;a1=-2*cw/a0;a2=(1-al)/a0}const v=x[i],y=b0*v+b1*a+b2*b-a1*c-a2*d;b=a;a=v;d=c;c=y;x[i]=y}return x}
const noise=s=>{const b=buf(s);for(let i=0;i<b.length;i++)b[i]=nz();return b};
const brown=s=>{const b=buf(s);let v=0;for(let i=0;i<b.length;i++){v=v*.996+nz()*.09;b[i]=v}return b};
const env=(x,f)=>{for(let i=0;i<x.length;i++)x[i]*=f(i/SR);return x};
const ad=(a,d,p=0)=>t=>t<p?0:(t-p<a?(t-p)/a:exp(-(t-p-a)/d));
const mix=(o,x,g=1,at=0)=>{const k=floor(at*SR);for(let i=0;i<x.length&&i+k<o.length;i++)if(i+k>=0)o[i+k]+=x[i]*g;return o};
const tone=(s,f,e,h=[1])=>{const b=buf(s);let p=0;for(let i=0;i<b.length;i++){const t=i/SR;p+=TAU*(typeof f=='function'?f(t):f)/SR;let v=0;for(let k=0;k<h.length;k++)v+=h[k]*sin(p*(k+1));b[i]=v*e(t)}return b};
const modal=(s,ms,g=1)=>{const b=buf(s);for(const[f,a,d]of ms){const ph=rn()*TAU;for(let i=0;i<b.length;i++){const t=i/SR;b[i]+=a*g*sin(TAU*f*t+ph)*exp(-t/d)}}return b};
// Freeverb style room
function verb(L,Rr,o={}){const n=L.length,fb=o.fb??.84,dp=o.damp??.3,wet=[new Float32Array(n),new Float32Array(n)],C=[1116,1188,1277,1356,1422,1491,1557,1617],A=[556,441,341,225];for(let c=0;c<2;c++){const src=c?Rr:L,w=wet[c];for(const l of C){const N=l+c*23,b=new Float32Array(N);let k=0,f=0;for(let i=0;i<n;i++){const y=b[k];f=y*(1-dp)+f*dp;b[k]=src[i]*.03+f*fb;w[i]+=y;if(++k==N)k=0}}for(const l of A){const N=l+c*23,b=new Float32Array(N);let k=0;for(let i=0;i<n;i++){const y=b[k],v=w[i];b[k]=v+y*.5;w[i]=y-v;if(++k==N)k=0}}}return wet}
const norm=(chs,p=.89)=>{let m=0;for(const c of chs)for(const v of c)m=max(m,abs(v));for(const c of chs)for(let i=0;i<c.length;i++)c[i]*=p/(m||1);return chs};
/* ---------- Sound effects ---------- */
const fx={};
const save=(n,b,o={})=>{const N=b.length,f=floor(.012*SR);for(let i=0;i<b.length;i++)b[i]=tanh(b[i]*(o.drive||1));if(o.room){const w=verb(b,b,{fb:o.fb||.78});for(let i=0;i<N;i++)b[i]=b[i]+(w[0][i]+w[1][i])*.5*o.room}if(!o.loop)for(let i=0;i<f*4;i++)b[N-1-i]*=i/(f*4);norm([b],o.p||.9);wav('fx_'+n,[b])};
const grains=(s,n,mk,dist=u=>u)=>{const b=buf(s);for(let i=0;i<n;i++){const u=dist(rn());mix(b,mk(u),1,u*s*.85)}return b};
const crackle=(s,n,lo,hi,g=1)=>grains(s,n,u=>env(filt(noise(.03),'bp',lo+rn()*(hi-lo),2),t=>g*(1-u*.7)*rn()*2*exp(-t/.004)));
{// fire: roar, body, crackles
 let b=buf(.75);mix(b,env(filt(noise(.75),'bp',t=>300+1500*exp(-t*5),.8),t=>min(1,t/.02)*exp(-t/.16)),1.6);mix(b,env(filt(brown(.75),'lp',260),t=>min(1,t/.015)*exp(-t/.2)),2.2);mix(b,crackle(.75,34,1500,6500,.9));save('magma',b,{drive:1.4});
 b=buf(2.4);mix(b,env(filt(brown(2.4),'lp',t=>520*exp(-t*.9)+60),t=>min(1,t/.01)*exp(-t/.6)),4);mix(b,tone(2.4,t=>38+70*exp(-t*9),ad(.004,.45)),1.3);mix(b,env(filt(noise(2.4),'bp',t=>240+1800*exp(-t*3),.6),t=>min(1,t/.02)*exp(-t/.45)),1.2);mix(b,crackle(2.4,110,900,6000,.8));save('magmaH',b,{drive:1.6,room:.7});}
{// ice: glassy modes, crunch
 const shard=(d,lo,hi)=>modal(d,[0,1,2,3].map(()=>[lo+rn()*(hi-lo),.25+rn()*.4,.02+rn()*.1]));
 let b=buf(.6);mix(b,env(filt(noise(.6),'hp',3800),ad(.003,.05)),.7);mix(b,env(filt(noise(.6),'bp',t=>5200-4200*t,2.5),ad(.01,.13)),.9);for(let i=0;i<7;i++)mix(b,shard(.3,1800,7200),.5,.01+i*.028*rn()*2);save('frost',b,{room:.5});
 b=buf(2.2);mix(b,env(filt(noise(2.2),'bp',t=>900+4200*min(1,t*2.4),1.4),t=>min(1,t/.05)*exp(-t/.35)),1.2);mix(b,tone(2.2,t=>52+40*exp(-t*8),ad(.004,.3)),.9);mix(b,grains(1.5,80,u=>shard(.25,1200,8000),u=>u*u),.5);mix(b,grains(1.2,60,()=>env(filt(noise(.04),'hp',2500),t=>rn()*exp(-t/.006)),u=>u*u),1);save('frostH',b,{room:.8});
 b=buf(1.5);mix(b,env(filt(noise(1.5),'hp',2600),ad(.001,.05)),1.1);mix(b,grains(1.3,70,u=>shard(.35,1500,9000),u=>u*u*u),.6);mix(b,modal(.5,[[420,.6,.05],[910,.5,.05]]),1);save('shatter',b,{room:.6});}
{// electricity and thunder
 let b=buf(.55);for(let i=0;i<b.length;i++){const t=i/SR,g=(sin(TAU*118*t)>.2?1:.25)*(rn()>.35?1:.2);b[i]=nz()*g*exp(-t/.1)}filt(b,'hp',900);mix(b,env(noise(.55),ad(.0005,.012)),1.4);mix(b,tone(.55,t=>1700*exp(-t*22)+90,ad(.001,.07),[1,.5,.33,.25]),.35);save('storm',b,{drive:1.6});
 b=buf(3.2);mix(b,env(noise(3.2),ad(.0005,.035)),1.6);for(const[at,g,l]of[[0,3.4,.5],[.12,2.6,.3],[.33,2.2,.6],[.8,1.5,.8],[1.4,.9,.6]])mix(b,env(filt(brown(2.4),'lp',t=>900*exp(-t*3)+90),ad(.01,l)),g,at);mix(b,crackle(.35,60,1800,7000,1.6));save('thunder',b,{drive:1.5,room:.8,fb:.86});
 b=buf(1.8);for(let i=0;i<b.length;i++){const t=i/SR;b[i]=nz()*(sin(TAU*(60+90*t)*t)>0?1:.1)*min(1,t/.7)*exp(-max(0,t-.8)/.3)}filt(b,'bp',t=>400+2600*t,1);mix(b,tone(1.8,t=>70+260*t*t,t=>min(1,t/.8)*exp(-max(0,t-.8)/.25),[1,.6,.4,.3]),.5);save('stormH',b,{room:.5});}
{// rock
 const thud=(d,f)=>env(modal(d,[[f,1,.07],[f*1.62,.6,.045],[f*2.7,.4,.03],[f*4.3,.25,.018]]),t=>min(1,t/.001)),grit=(n,s)=>grains(s,n,u=>env(filt(noise(.05),'bp',350+rn()*2600,1.6),t=>(1-u)*rn()*1.8*exp(-t/.009)),u=>u*u);
 let b=buf(.9);mix(b,thud(.4,92),1.3);mix(b,env(filt(brown(.9),'lp',480),ad(.003,.12)),2.6);mix(b,grit(60,.9),1.2);save('stone',b,{drive:1.5});
 b=buf(2.4);mix(b,env(filt(brown(2.4),'lp',t=>420-90*t),t=>min(1,t/.06)*exp(-t/.7)*(.7+.3*sin(t*61)*sin(t*23))),4);for(let i=0;i<9;i++)mix(b,thud(.4,60+rn()*70),.9,i*.09*rn()*1.8);mix(b,grit(190,2.2),1.3);save('stoneH',b,{drive:1.6,room:.4});
 b=buf(1.9);mix(b,tone(1.9,t=>34+95*exp(-t*14),ad(.002,.38)),1.6);mix(b,env(filt(noise(1.9),'lp',t=>3800*exp(-t*7)+110),ad(.002,.22)),1.5);mix(b,env(filt(brown(1.9),'lp',220),ad(.01,.5)),2.4);mix(b,grit(70,1.6),.8);save('boom',b,{drive:1.9,room:.4});
 b=buf(.32);mix(b,thud(.3,165),1.2);mix(b,env(filt(noise(.32),'bp',1900,.8),ad(.0008,.022)),1.5);mix(b,tone(.32,t=>70+160*exp(-t*40),ad(.001,.06)),1.2);save('hit',b,{drive:1.7});
 for(const[n,f,h]of[['stepG',900,1],['stepS',2300,0]]){b=buf(.2);if(h){mix(b,grains(.13,26,()=>env(filt(noise(.03),'bp',1400+rn()*3800,1.3),t=>rn()*exp(-t/.006))),1);mix(b,env(filt(brown(.2),'lp',260),ad(.004,.03)),1.6)}else{mix(b,thud(.15,210),.7);mix(b,env(filt(noise(.2),'bp',f,1),ad(.001,.014)),1);mix(b,grit(9,.14),.8)}save(n,b,{p:.7})}
 b=buf(.5);mix(b,thud(.3,75),1.2);mix(b,env(filt(brown(.5),'lp',330),ad(.002,.09)),2.4);mix(b,grit(20,.4),.6);save('land',b,{drive:1.3});}
{// air and body
 const woosh=(s,f0,f1,q,a,d)=>env(filt(noise(s),'bp',t=>{const u=min(1,t/s);return f0+(f1-f0)*sin(u*PI)},q),t=>min(1,t/a)**1.5*exp(-max(0,t-a)/d));
 save('dash',mix(woosh(.5,350,2600,1.1,.05,.09),env(filt(brown(.5),'lp',300),ad(.02,.08)),1.6));save('jump',woosh(.35,300,1300,1.3,.03,.07),{p:.6});
 let b=buf(1.3);for(let i=0;i<3;i++)mix(b,woosh(.5,180,1100-i*150,.9,.07,.08),1.1,i*.17);mix(b,env(filt(noise(1.3),'hp',2400),t=>.3*exp(-t/.05)));[587.3,880,1174.7].forEach((f,i)=>mix(b,tone(1.1,f,ad(.01,.3),[1,.2,.08]),.13,.05+i*.07));save('wings',b,{room:.6});
 save('flap',mix(woosh(.45,140,800,.9,.08,.08),env(filt(brown(.45),'lp',200),ad(.05,.08)),1.4),{p:.7});
 b=buf(.6);mix(b,tone(.6,t=>70+110*exp(-t*16),ad(.002,.13)),1.4);mix(b,env(filt(noise(.6),'bp',800,.9),ad(.001,.06)),1.2);mix(b,woosh(.4,300,900,1,.02,.06),.6);save('hurt',b,{drive:1.6});
 b=buf(1.4);mix(b,grains(1.1,60,()=>modal(.2,[[500+rn()*2600,rn()*.5,.03],[1200+rn()*3000,rn()*.3,.02]]),u=>u*u),1);mix(b,woosh(1,1400,300,1.2,.1,.25),.9);save('die',b,{room:.7});
 b=buf(.5);[0,.11].forEach(a=>mix(b,tone(.3,t=>640+60*sin(t*90),ad(.004,.05),[1,.5,.6,.2,.3]),.6,a));save('warn',b,{room:.4,p:.55});
 b=buf(.6);mix(b,tone(.6,t=>900*exp(-t*7)+130,ad(.004,.12),[1,.4,.5,.2]),.8);mix(b,woosh(.5,700,1900,1.4,.02,.09),.8);save('shot',b,{p:.7});}
const bell=(f,d,g=1)=>modal(d,[[.5,.5,1.6],[1,1,1],[1.19,.45,.7],[1.5,.35,.55],[2,.6,.5],[2.51,.25,.3],[2.66,.22,.28],[3.01,.2,.22],[4.1,.14,.13],[5.4,.1,.07]].map(([r,a,q])=>[f*r,a*g,q*d*.36]));
{let b=buf(6);mix(b,bell(98,6),1);mix(b,bell(146.8,5),.35,.01);mix(b,env(filt(noise(.2),'bp',1400,.8),ad(.001,.02)),.8);save('bell',b,{room:.8,fb:.88});
 b=buf(1.6);[523.3,659.3,784,1046.5].forEach((f,i)=>mix(b,tone(1.2,f,ad(.01,.3),[1,.3,.1]),.4,i*.07));save('heal',b,{room:.7,p:.6});
 b=buf(1.8);[784,1174.7,1568].forEach((f,i)=>mix(b,bell(f,1.5),.4,i*.05));save('ring',b,{room:.6,p:.7});
 b=buf(.25);mix(b,tone(.25,1318,ad(.002,.04),[1,.3]),.6);mix(b,env(filt(noise(.1),'hp',3000),ad(.001,.006)),.3);save('sel',b,{p:.45});
 b=buf(.09);mix(b,tone(.09,t=>520+90*sin(t*140),ad(.004,.02),[1,.35,.1]),1);save('talk',b,{p:.35});
 [293.7,349.2,440,523.3].forEach((f,i)=>save('note'+i,bell(f,2.6),{room:.6,p:.75}));
 b=buf(4.5);for(const f of[73.4,110,146.8,220,293.7,440])mix(b,tone(4.5,t=>f*(1+.003*sin(t*5+f)),t=>min(1,t/.06)*exp(-t/1.2),[1,.5,.33,.25,.2,.16]),.3);mix(b,bell(146.8,4.5),.9);mix(b,env(filt(brown(4.5),'lp',240),ad(.01,.9)),3);mix(b,env(filt(noise(4.5),'bp',t=>4500*exp(-t*2)+200,.7),ad(.01,.5)),.9);save('ult',b,{drive:1.4,room:.8});}
// loops: rendered long, then the end is blended into the start
const loopy=(x,s)=>{const n=floor(s*SR),o=new Float32Array(n),f=x.length-n;for(let i=0;i<n;i++)o[i]=i<f?x[i]*sqrt(i/f)+x[n+i]*sqrt(1-i/f):x[i];return o};
const pre=chs=>chs.map(c=>{const a=floor(.1*SR),z=floor(.3*SR),n=c.length,o=new Float32Array(n+a+z);for(let i=0;i<o.length;i++)o[i]=c[((i-a)%n+n)%n];return o});
{const w=s=>{const b=noise(s);filt(b,'bp',t=>420+200*sin(t*.9)+130*sin(t*2.1+1),.6);mix(b,filt(brown(s),'lp',300),1.1);return b};save('wind',pre([loopy(w(9),8)])[0],{loop:1,p:.7});
 const chirp=(f,n,sp)=>{const b=buf(n*sp+.15);for(let i=0;i<n;i++)mix(b,tone(.1,t=>f*(1+.16*sin(t*55+i)-t*1.2),t=>sin(min(1,t/.1)*PI)**2,[1,.12]),1,i*sp);return b};
 let b=buf(17);mix(b,filt(noise(17),'bp',t=>620+220*sin(t*.7),.5),.05);for(let i=0;i<17;i++)mix(b,chirp(2300+rn()*2700,1+floor(rn()*5),.09+rn()*.08),.1+.18*rn(),rn()*15.8);save('birds',pre([loopy(b,16)])[0],{loop:1,room:.7,p:.6});
 b=buf(9);for(const[f,r,g]of[[4300,17,.5],[3750,13,.35],[5100,21,.22]])mix(b,tone(9,f,t=>max(0,sin(t*r*TAU*.5))**3*(.5+.5*sin(t*2.2+f)),[1,.2]),g);mix(b,filt(noise(9),'bp',500,.5),.05);save('night',pre([loopy(b,8)])[0],{loop:1,p:.45});
 b=noise(13);filt(b,'lp',t=>700+600*sin(t*TAU/6)**2);env(b,t=>.25+.75*pow(.5+.5*sin(t*TAU/6),2.2));save('sea',pre([loopy(b,12)])[0],{loop:1,p:.6});}
/* ---------- Music ---------- */
const mid=m=>440*pow(2,(m-69)/12);
class Track{constructor(bpm,beats){this.b=60/bpm;this.len=beats*this.b;this.n=floor((this.len+7)*SR);this.L=new Float32Array(this.n);this.R=new Float32Array(this.n);this.sL=new Float32Array(this.n);this.sR=new Float32Array(this.n)}
 add(x,beat,g,pan=0,send=.4){const k=floor((beat*this.b+(rn()-.5)*.008)*SR),l=g*cos((pan+1)*PI/4),r=g*sin((pan+1)*PI/4);for(let i=0;i<x.length;i++){const j=i+k;if(j<0||j>=this.n)continue;this.L[j]+=x[i]*l;this.R[j]+=x[i]*r;this.sL[j]+=x[i]*l*send;this.sR[j]+=x[i]*r*send}}
 done(name,p=.8){const w=verb(this.sL,this.sR,{fb:.88,damp:.35}),n=floor(this.len*SR),o=[this.L,this.R].map((c,k)=>{const q=new Float32Array(n);for(let i=0;i<this.n;i++)q[i%n]+=c[i]+w[k][i]*1.5;return q});for(const c of o){let m=0;for(const v of c)m=max(m,abs(v));for(let i=0;i<n;i++)c[i]=tanh(c[i]/m*1.7)}norm(o,p);wav('mu_'+name,pre(o))}}
const memo={};const M=(k,f)=>memo[k]??=f();
const pluck=(m,d=2.2,br=.5)=>M('p'+m+d+br,()=>{const f=mid(m),N=SR/f,n=floor(N),fr=N-n,b=buf(d),q=new Float32Array(n+1);let l=0;for(let i=0;i<=n;i++){l=l*(1-br)+nz()*br;q[i]=l}let k=0,p=0;for(let i=0;i<b.length;i++){const a=q[k],c=q[(k+1)%(n+1)],v=a*(1-fr)+c*fr;b[i]=v;q[k]=(v*.5+p*.5)*.9965;p=v;k=(k+1)%(n+1)}env(b,t=>min(1,t/.002)*min(1,(d-t)/.2));const y=b.slice();filt(y,'bp',220,1.2);mix(b,y,.8);return norm([b],1)[0]});
const flute=(m,d)=>M('f'+m+d,()=>{const f=mid(m),b=tone(d+.25,t=>f*(1+.0045*sin(TAU*5.1*t)*min(1,t/.5)-.012*exp(-t*28)),t=>min(1,t/.07)*min(1,max(0,d+.2-t)/.18)*(.9+.1*sin(TAU*5.1*t)),[1,.34,.13,.05,.02]);const h=filt(noise(d+.25),'bp',f*2,1.6);env(h,t=>(.09+.22*exp(-t*16))*min(1,t/.02)*min(1,max(0,d+.2-t)/.15));return mix(b,h,1)});
const saws=(m,d,a,rl,cut,vo=5)=>M('s'+[m,d,a,rl,cut,vo],()=>{const b=buf(d+rl),f=mid(m);for(let v=0;v<vo;v++){const df=f*(1+(v-(vo-1)/2)*.0032),dt=df/SR;let p=rn();for(let i=0;i<b.length;i++){p+=dt*(1+.0015*sin(TAU*4.7*i/SR+v));if(p>=1)p-=1;let s=2*p-1;if(p<dt){const x=p/dt;s-=x+x-x*x-1}else if(p>1-dt){const x=(p-1)/dt;s-=x*x+x+x+1}b[i]+=s/vo}}filt(b,'lp',typeof cut=='function'?cut:t=>cut*(.55+.45*min(1,t/(a+.01))),.6);filt(b,'lp',5200,.6);return env(b,t=>min(1,t/a)*(t>d?max(0,1-(t-d)/rl)**1.6:1))});
const choir=(m,d)=>M('c'+m+d,()=>{const s=saws(m,d,.7,1.4,3200,4).slice(),o=buf(s.length/SR);for(const[f,q,g]of[[640,7,1],[1080,9,.55],[2500,10,.2]])mix(o,filt(s.slice(),'bp',f,q),g*2);return o});
const drum=(f,d,h=1)=>M('d'+f+d+h,()=>{const b=tone(d*4,t=>f*(1+1.5*exp(-t*34)),ad(.0015,d));mix(b,tone(d*2,f*1.59,ad(.001,d*.35)),.35);mix(b,env(filt(noise(.12),'bp',f*9,.7),ad(.0008,.014)),.8*h);mix(b,env(filt(brown(.4),'lp',400),ad(.001,.05)),1.2*h);for(let i=0;i<b.length;i++)b[i]=tanh(b[i]*1.3);return b});
const shake=()=>env(filt(noise(.12),'hp',5200),t=>min(1,t/.02)*exp(-t/.025));const mbell=(m,d=4)=>M('b'+m+d,()=>bell(mid(m),d,.5));
const piano=(m,d=3)=>M('k'+m+d,()=>{const f=mid(m),b=buf(d);for(let k=1;k<9;k++){const fk=f*k*sqrt(1+.00035*k*k);if(fk>9000)break;for(let i=0;i<b.length;i++){const t=i/SR;b[i]+=sin(TAU*fk*t)*exp(-t*(.7+k*.55+m*.012))/pow(k,1.25)}}mix(b,env(filt(noise(.05),'lp',1400),ad(.001,.008)),.4);return env(b,t=>min(1,t/.003)*min(1,(d-t)/.3))});
// The Ring theme: rises a fifth, leans on the ninth, then falls home. [beat, note, length]
const T1=[[0,62,1.5],[1.5,69,.5],[2,71,2],[4,72,1],[5,71,.5],[5.5,67,2.5],[8,65,1.5],[9.5,69,.5],[10,76,3],[13,74,1],[14,72,2],[16,71,1.5],[17.5,67,.5],[18,69,3],[21,64,1],[22,65,2],[24,64,1],[25,60,1],[26,62,6]];
const T2=[[0,74,1],[1,76,1],[2,77,3],[5,76,1],[6,72,2],[8,74,1.5],[9.5,71,.5],[10,67,4],[14,69,2],[16,70,2],[18,74,1.5],[19.5,77,.5],[20,76,3],[23,72,1],[24,69,2],[26,71,2],[28,69,4]];
const CH=[[50,57,62,65],[55,59,62,69],[53,57,60,67],[48,55,60,64],[55,59,62,67],[53,57,60,64],[57,60,64,67],[50,57,62,64]],CB=[[46,53,58,62],[48,55,60,64],[43,50,58,62],[45,52,57,61],[46,53,58,65],[48,55,60,64],[50,53,57,64],[45,52,57,61]];
{const t=new Track(76,96);// Exploring
 for(let s=0;s<3;s++)CH.forEach((c,i)=>{const C=s==1?CB[i]:c,b=s*32+i*4;C.forEach((m,k)=>t.add(saws(m,4*t.b,1.1,1.6,900),b,.1,(k-1.5)*.35,.6));t.add(saws(C[0]-12,4*t.b,.3,.8,380,3),b,.2,0,.15);const ar=[0,2,1,3,2,1,3,2];for(let k=0;k<8;k++)if(s||i>1||k%2==0)t.add(pluck(C[ar[(k+i)%8]]+12,2.4,.45),b+k*.5,.17+(k%4==0)*.06,-.45+.1*(k%3),.45);if(s==1)C.slice(1).forEach((m,k)=>t.add(choir(m+12,3.9*t.b),b,.09,(k-1)*.5,.8))});
 for(const[b,m,l]of T1)t.add(flute(m+12,l*t.b),32*0+b,.2,.15,.6);for(const[b,m,l]of T2)t.add(flute(m,l*t.b),32+b,.23,.15,.6);for(const[b,m,l]of T1){t.add(saws(m+12,l*t.b,.12,.5,2300),64+b,.15,.25,.6);t.add(flute(m+12,l*t.b),64+b,.13,-.2,.6)}
 for(let b=16;b<96;b+=4){t.add(drum(62,.24),b,.42,0,.3);t.add(drum(94,.13,.6),b+2.5,.2,.25,.3);if(b>=32)t.add(drum(94,.13,.6),b+3.5,.16,-.25,.3);for(let k=0;k<8;k++)if(b>=32)t.add(shake(),b+k*.5,.035+.03*(k%2),.5,.2)}
 [0,16,32,48,64,80].forEach((b,i)=>t.add(mbell([86,81,82,81,86,88][i],4),b,.07,-.6,.9));t.done('explore',.72)}
{const t=new Track(138,96);// Battle
 const RT=[38,38,34,36,38,41,43,45,38,38,34,36];for(let b=0;b<12;b++){const r=RT[b],B=b*8;for(let k=0;k<16;k++){const m=r+12+[0,0,12,0,7,0,10,0,0,12,0,7,0,5,3,2][k];t.add(saws(m,.16,.006,.09,t=>2600*exp(-t*9)+500,3),B+k*.5,.21+(k%4==0)*.08,(k%2?.3:-.3),.2)}
  for(const[k,f,g]of[[0,54,.75],[1.5,70,.4],[2.5,70,.45],[3,54,.55],[4,54,.75],[5,82,.35],[5.5,70,.45],[6.5,82,.4],[7,54,.5],[7.5,70,.4]])t.add(drum(f,.2),B+k,g,f>60?.25:0,.28);for(let k=0;k<16;k++)t.add(shake(),B+k*.5,.05+.05*(k%2),.4,.15);
  if(b>=4)[0,7,12,15].forEach((x,k)=>{t.add(saws(r+12+x,7*t.b,.25,.6,1300),B,.085,(k-1.5)*.4,.5)});if(b%4==3)for(let k=0;k<6;k++)t.add(drum(60+k*7,.14),B+5+k*.5,.3+k*.06,(k-2.5)*.25,.3)}
 const T3=[[0,62,1],[1,69,3],[4,67,1],[5,65,1],[6,64,2],[8,65,1],[9,70,3],[12,69,1.5],[13.5,65,.5],[14,67,2],[16,69,1],[17,74,3],[20,72,1],[21,70,1],[22,69,2],[24,67,1.5],[25.5,64,.5],[26,65,2],[28,64,4]];for(const s of[32,64])for(const[b,m,l]of T3){t.add(saws(m+(s>32?0:-12),l*t.b,.04,.25,t=>1500+1600*exp(-t*5),6),s+b,.3,-.1,.4);if(s>32)t.add(saws(m+12,l*t.b,.06,.25,2600),s+b,.13,.3,.5)}t.done('battle',.78)}
{const t=new Track(104,64);// The Bellringer
 const RT=[38,38,39,37,38,34,39,37];RT.forEach((r,i)=>{const B=i*8;t.add(mbell(r+24,6),B,.55,0,.9);t.add(mbell(r+31,5),B+4,.3,.4,.9);[0,6,7,12].forEach((x,k)=>t.add(choir(r+24+x,7.6*t.b),B,.17,(k-1.5)*.45,.8));for(let k=0;k<16;k++)t.add(saws(r+[0,12,0,1,0,12,7,6][k%8],.2,.006,.1,t=>1900*exp(-t*8)+300,4),B+k*.5,.27,0,.15);for(const[k,g]of[[0,.9],[.75,.5],[1.5,.6],[3,.5],[4,.9],[4.75,.5],[5.5,.6],[6.5,.5],[7,.6],[7.5,.7]])t.add(drum(48+(k%1?18:0),.26),B+k,g,0,.35);
  [0,3.5,6].forEach(k=>[12,19,24].forEach(x=>t.add(saws(r+x,.5*t.b,.02,.3,t=>2600*exp(-t*4)+400,5),B+k,.16,(x-18)*.05,.4)))});
 for(const[b,m,l]of T1)t.add(saws(m-(b>23?0:0),l*2*t.b*.95,.05,.4,1900,6),b*2,.2,.2,.6);t.done('boss',.8)}
{const t=new Track(60,48);// Story, title and ending
 const C=[[50,57,65],[55,62,67],[48,55,64],[53,60,69],[46,53,62],[53,57,60],[55,59,65],[57,61,64],[50,57,65],[55,62,71],[53,60,69],[50,57,62]];C.forEach((c,i)=>{const b=i*4;t.add(piano(c[0]-12,5),b,.32,-.2,.5);[0,1,2,1].forEach((k,j)=>t.add(piano(c[k]+12,3.5),b+j+.02,.17,-.1,.55));c.forEach((m,k)=>t.add(saws(m,4*t.b,1.5,2,i>5?1100:700),b,.085+(i>5)*.035,(k-1)*.5,.7));if(i>7)c.forEach((m,k)=>t.add(choir(m+12,3.9),b,.09,(1-k)*.5,.8))});
 for(const[b,m,l]of T1){if(b<16)t.add(piano(m+12,4),b,.27,.2,.6);t.add(flute(m+12,l*t.b),16+b,.17,.2,.7)}t.add(mbell(74,6),0,.1,.5,1);t.add(mbell(81,6),32,.09,-.5,1);t.done('story',.72)}
