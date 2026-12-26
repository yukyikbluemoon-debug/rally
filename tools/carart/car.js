import * as THREE from 'three';
import * as BU from 'three/addons/utils/BufferGeometryUtils.js';
const cl=(v,a,b)=>v<a?a:v>b?b:v, ss=(a,b,x)=>{x=cl((x-a)/(b-a),0,1);return x*x*(3-2*x)}, mix=(a,b,t)=>a+(b-a)*t;
const WL0=-Math.PI*.125-0;
const lin=(p,x)=>{for(let i=0;i<p.length-1;i++)if(x<=p[i+1][0]){const a=p[i],b=p[i+1],t=cl((x-a[0])/(b[0]-a[0]),0,1);return mix(a[1],b[1],t)}return p[p.length-1][1]};
const smo=(p)=>(x)=>{let s=0;for(let i=-3;i<=3;i++)s+=lin(p,x+i*.045);return s/7};
export const DW=1.33,RW=.345,RA=.415;
const Wd=(d)=>.90-.15*Math.pow(Math.max(0,(d-1.25)/.9),2.2)-.07*Math.pow(Math.max(0,(-d-1.5)/.65),2.2);
const top=smo([[-2.15,.93],[-1.9,.965],[-1.2,.95],[-.4,.925],[.5,.915],[.95,.90],[1.5,.835],[1.9,.735],[2.15,.655]]), bot=smo([[-2.15,.33],[-1.75,.22],[-1,.19],[1,.19],[1.7,.17],[2.15,.17]]);
const roof=smo([[-1.99,.95],[-1.86,1.03],[-1.42,1.30],[-1.05,1.395],[-.4,1.43],[.05,1.405],[.28,1.33],[1.0,.885]]);
function shell(rows,cols,fn){const p=[],ix=[];for(let i=0;i<=rows;i++)for(let j=0;j<=cols;j++){p.push(...fn(i/rows,j/cols))}for(let i=0;i<rows;i++)for(let j=0;j<cols;j++){const a=i*(cols+1)+j,b=a+cols+1;ix.push(a,b,a+1,a+1,b,b+1)}const g=new THREE.BufferGeometry;g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setIndex(ix);return g}
function bodyPt(d,q){ // q 0..1 half section, underside centre -> top centre
  const W=Wd(d),hb=bot(d),ht=top(d),hs=ht-.085;let u,h;if(q<.12){const t=q/.12;u=W*.9*t;h=hb-.0+.0*t}else if(q<.62){const t=(q-.12)/.5;h=mix(hb,hs,t);u=W*(.9+.1*ss(0,.16,t))*(1-.035*Math.pow(Math.max(0,(h-.62)/.3),2))-.02*ss(.36,.5,h)*(1-ss(.56,.70,h));u+=.012*(ss(.70,.725,h)-ss(.74,.9,h))}else if(q<.76){const a=(q-.62)/.14*Math.PI/2;u=W*.965-.10*(1-Math.cos(a));h=hs+.085*Math.sin(a)}else{const t=(q-.76)/.24,u0=W*.965-.10;u=u0*(1-t);h=ht+.035*(1-Math.pow(1-t,2))*ss(-2.2,-1.9,d)}
  if(q>=.12){for(const w of[-DW,DW]){const e=Math.hypot(d-w,h-RW),k=Math.exp(-Math.pow((e-RA-.015)/.10,2));const side=q<.62?1:cl(1-(q-.62)/.16,0,1);u+=.085*k*side*(w<0?1.12:1);if(q>.55&&q<.95)h+=.028*Math.exp(-Math.pow((d-w)/.34,2))*Math.exp(-Math.pow((u-W*.86)/.13,2))}}
  return [u,h]}
let SEG=1;const sg=(n)=>Math.max(6,Math.round(n*SEG/2)*2);
function bodyGeo(){const parts=[],E=2.12,rd=.13;for(const s of[-1,1]){
  parts.push(shell(sg(190),sg(96),(a,q)=>{let d=(a*2-1)*E,k=Math.max(0,(Math.abs(d)-(E-rd))/rd);let [u,h]=bodyPt(d,q);const c=1-Math.sqrt(1-k*k*.96);const hm=mix(bot(d),top(d),.5);u-=rd*.9*c*ss(0,.4,u/.5);h=h+(hm-h)*c*.24;const f=d>0?.17:.10;d-=Math.sign(d)*f*Math.pow(Math.abs((h-(d>0?.42:.62))/.42),2)*ss(1.5,2.1,Math.abs(d));if(d>0)d-=.10*Math.pow(u/.8,4)*ss(1.6,2.1,d);else d+=.06*Math.pow(u/.85,4)*ss(1.6,2.1,-d);return [s*u,h,d]}));
  for(const z of[-1,1])parts.push(shell(sg(30),sg(40),(a,b)=>{let d=z*E;let [ue,]=[0];const hb=bot(d),ht=top(d),hm=(hb+ht)/2,c=1-Math.sqrt(1-.96);let h=mix(hb,ht,a);let lo=0,hi=1;/* width at this height */let best=0;for(let i=0;i<=40;i++){const q=.12+.64*i/40,[uu,hh]=bodyPt(d,q);if(hh<=h+1e-6)best=uu}let [u0]=[best];h=h+(hm-h)*c*.24;u0-=rd*.9*c;let u=u0*b;let dd=d;const f=z>0?.17:.10;dd-=z*f*Math.pow(Math.abs((h-(z>0?.42:.62))/.42),2);if(z>0)dd-=.10*Math.pow(u/.8,4);else dd+=.06*Math.pow(u/.85,4);return [s*u,h,dd]}))}
 return fin(parts,.7)}
function fin(parts,cr){const g=BU.mergeGeometries(parts.map(p=>p.toNonIndexed()));return BU.toCreasedNormals(BU.mergeVertices(g,1e-4),cr)}
function orient(g,cen){const p=g.attributes.position,n=g.attributes.normal;/* make every triangle face outward */for(let i=0;i<p.count;i+=3){const a=[0,1,2].map(k=>new THREE.Vector3().fromBufferAttribute(p,i+k)),e=a[1].clone().sub(a[0]).cross(a[2].clone().sub(a[0])),m=a[0].clone().add(a[1]).add(a[2]).divideScalar(3).sub(new THREE.Vector3(0,cen,cl(a[0].z,-1.75,1.75)));const N=[0,1,2].map(k=>new THREE.Vector3().fromBufferAttribute(n,i+k));const flipT=e.dot(m)<0;const nd=N[0].clone().add(N[1]).add(N[2]).dot(m)<0;const o=flipT?[0,2,1]:[0,1,2];o.forEach((k,j)=>{p.setXYZ(i+j,a[k].x,a[k].y,a[k].z);const v=N[k];if(nd)v.negate();n.setXYZ(i+j,v.x,v.y,v.z)})}return g}
function cabGeo(){const parts=[];for(const s of[-1,1])parts.push(shell(sg(130),sg(64),(a,q)=>{const d=mix(-1.98,1.0,a),hb=top(d)-.03,ht=Math.max(hb+.001,roof(d)),H=ht-hb,k=cl(H/.5,0,1);const wb=.775-.05*ss(-1.2,-1.98,d)-.03*ss(.3,1,d),wr=mix(wb,.585,k);let u,h;const r=.07*k;if(q<.45){const t=q/.45;h=mix(hb,ht-r,t);u=mix(wb,wr,Math.pow(t,1.15))+.018*Math.sin(t*3.14)*k}else if(q<.6){const e=(q-.45)/.15*Math.PI/2;u=wr-r*1.1*(1-Math.cos(e));h=ht-r+r*Math.sin(e)}else{const t=(q-.6)/.4,u0=wr-r*1.1;u=u0*(1-t);h=ht+.03*k*(1-(1-t)*(1-t))}return [s*u,h,d]}));return fin(parts,.75)}
const canv=(w,h,f)=>{const c=document.createElement('canvas');c.width=w;c.height=h;f(c.getContext('2d'),w,h);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=16;return t};
export function buildCar(o={}){
 SEG=o.seg||1;const wheels=[];
 const brk={value:o.brake?1:0},car=new THREE.Group,night=o.night,toon=o.toon;const C=(x)=>new THREE.Color(x);
 const sideTex=(mir)=>canv(2048,512,(g,w,h)=>{const T=(t,x,y)=>{g.save();g.translate(x,y);if(mir)g.scale(-1,1);g.fillText(t,0,0);g.restore()};const X=(d)=>(d+2.2)/4.4*w,Y=(y)=>h-(y-.1)/1.1*h;g.clearRect(0,0,w,h);g.lineJoin='round';
  g.fillStyle='#ffffff';g.beginPath();g.moveTo(X(-2.2),Y(.60));g.lineTo(X(-.55),Y(.50));g.lineTo(X(.95),Y(.36));g.lineTo(X(.95),Y(.33));g.lineTo(X(-.55),Y(.455));g.lineTo(X(-2.2),Y(.55));g.fill();g.fillStyle='#ff5a1f';g.beginPath();g.moveTo(X(-2.2),Y(.53));g.lineTo(X(-.55),Y(.435));g.lineTo(X(.95),Y(.315));g.lineTo(X(.95),Y(.30));g.lineTo(X(-.55),Y(.41));g.lineTo(X(-2.2),Y(.49));g.fill();
  g.fillStyle='#fff';g.beginPath();g.roundRect(X(-.17),Y(.845),X(.33)-X(-.17),Y(.545)-Y(.845),16);g.fill();g.fillStyle='#11131a';g.font='900 150px "Arial Black",Arial';g.textAlign='center';g.textBaseline='middle';T('7',X(.08),Y(.69));g.font='900 26px Arial';T('DUSTLINE',X(.08),Y(.572));
  g.fillStyle='rgba(255,255,255,.95)';g.font='italic 900 60px "Arial Black",Arial';T('KESTREL',X(-.86),Y(.80));g.font='900 26px Arial';T('GECKO GRIP',X(1.33),Y(.868));});
 const side=sideTex(0),sideM=sideTex(1);
 const mat=(o2)=>toon?new THREE.MeshToonMaterial({gradientMap:o.grad,color:o2.color,emissive:o2.emissive}):o.simple?new THREE.MeshStandardMaterial({color:o2.color,metalness:o2.metalness||0,roughness:o2.roughness==null?.6:o2.roughness,side:o2.side||0}):new THREE.MeshPhysicalMaterial(o2);
 const paint=(cab)=>{const m=o.simple?new THREE.MeshStandardMaterial({color:0xffffff,envMapIntensity:1.3}):new THREE.MeshPhysicalMaterial({color:0xffffff,metalness:.0,roughness:.35,clearcoat:1,clearcoatRoughness:.03,envMapIntensity:o.env||1.15});m.onBeforeCompile=(s)=>{Object.assign(s.uniforms,{cA:{value:C(o.main||0x1546d6)},cB:{value:C(o.acc||0xffc21a)},dec:{value:side},dem:{value:sideM},nt:{value:night?1:0},brk:brk});
  s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vP;varying vec3 vO;').replace('#include <begin_vertex>','#include <begin_vertex>\nvP=position;vO=normal;');
  s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>
varying vec3 vP;varying vec3 vO;uniform vec3 cA,cB;uniform sampler2D dec,dem;uniform float nt,brk;float gRo,gMe,gCc;vec3 gEm;
float aa(float x){float w=fwidth(x)*.7+1e-5;return smoothstep(-w,w,x);}float bx(vec2 p,vec2 c,vec2 r,float k){vec2 q=abs(p-c)-r+k;return aa(-(length(max(q,0.))+min(max(q.x,q.y),0.)-k));}
float ln(float x,float w){return 1.-smoothstep(w,w+fwidth(x)*1.2,abs(x));}float hs(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);}
float hex(vec2 p){p*=34.;vec2 r=vec2(1.,1.732),h=r*.5,a=mod(p,r)-h,b=mod(p-h,r)-h;vec2 g=dot(a,a)<dot(b,b)?a:b;g=abs(g);return max(dot(g,normalize(r)),g.x);}`).replace('#include <color_fragment>',`#include <color_fragment>
{float u=vP.x,h=vP.y,d=vP.z,au=abs(u);vec3 n=normalize(vO);float sd=smoothstep(.45,.75,abs(n.x)),tp=smoothstep(.55,.8,n.y);
gRo=.3;gMe=.55;gCc=1.;gEm=vec3(0.);float fx=d+.62*(h-.6),q0=clamp((fx+1.35)/1.25,0.,1.),sw=fract(fx*6.4);float wv=fwidth(fx)*6.4;float fd=q0<=0.?0.:q0>=1.?1.:1.-smoothstep(q0-wv,q0+wv,abs(sw-.5)*2.)*1.;fd=q0<=0.?0.:q0>=1.?1.:clamp(fd,0.,1.);vec3 c=mix(cB,cA,fd);
c*=1.+.10*(hs(floor(vP.xy*900.)+floor(vP.z*900.))-.5);float k;
${cab?`
float ht=0.;float gl=0.;
{float dd=d;float sideW=bx(vec2(d,h),vec2(-.33,1.12),vec2(.98,.155),.05);float cutA=aa((1.30-h)*1.42-(d-.20)*1.0+.0);float cutC=aa((d+1.52)-(h-.98)*.95);sideW*=cutA*cutC*sd*aa(1.268-h);float pil=ln(d+.44,.032);float seal=sideW;gl=max(gl,sideW*(1.-pil));k=sideW;c=mix(c,vec3(.012),k);gRo=mix(gRo,.5,k);gMe=mix(gMe,0.,k);
 float ws=bx(vec2(u,d),vec2(0.,.60),vec2(.60-.0*d,.335),.05)*(1.-sd)*aa(.735-.17*(1.-clamp((d-.25)/.7,0.,1.))-au);float rw=bx(vec2(u,d),vec2(0.,-1.50),vec2(.53,.27),.06)*(1.-sd);gl=max(gl,max(ws,rw));float fr=max(bx(vec2(u,d),vec2(0.,.60),vec2(.625,.36),.06)*(1.-sd),bx(vec2(u,d),vec2(0.,-1.50),vec2(.555,.295),.07)*(1.-sd));c=mix(c,vec3(.01),fr);
 c=mix(c,vec3(.018,.024,.034),gl);gRo=mix(gRo,.04,gl);gMe=mix(gMe,.0,gl);
 float vis=ws*aa(.36-d)*1.;c=mix(c,vec3(.9),vis*.0);c=mix(c,vec3(.01),ws*aa(d-.86));
 float heat=rw*ln(fract((d)*22.)-.5,.05)*.25;c+=heat*vec3(.25,.12,.05);
 float st=aa(.30-au)*tp*(1.-gl)*(1.-fr);c=mix(c,vec3(.93),st*(ln(au-.20,.055)));c=mix(c,vec3(1.,.35,.12),st*ln(au-.105,.018));}
`:`
vec2 sp=vec2(d,h);float eF=length(vec2(d-${DW},h-${RW})),eR=length(vec2(d+${DW},h-${RW}));float e=min(eF,eR);if(e<${RA}&&au>.5)discard;
{vec2 q=vec2((d+2.2)/4.4,(h-.1)/1.1);vec4 t1=texture2D(dec,q),t2=texture2D(dem,q);vec4 t=u>0.?t2:t1;t.rgb/=max(t.a,.01);c=mix(c,t.rgb,t.a*sd*step(-2.0,d));}
float st=tp*(1.-sd);c=mix(c,vec3(.93),st*ln(au-.20,.055)*step(0.,d));c=mix(c,vec3(1.,.35,.12),st*ln(au-.105,.018)*step(0.,d));
k=aa(${RA}+.028-e)*step(.5,au);c=mix(c,vec3(.02),k);gRo=mix(gRo,.6,k);gMe*=1.-k;gCc*=1.-k*.8;
k=aa(.265-h)*step(-1.95,d);c=mix(c,vec3(.018),k);gRo=mix(gRo,.55,k);gMe*=1.-k;gCc*=1.-k*.7;
float L=0.;L=max(L,sd*ln(d-.70-(h-.5)*.10*step(.5,h),.0045)*aa(h-.29));L=max(L,sd*ln(d+.45,.0045)*aa(h-.29));L=max(L,sd*ln(h-.292,.0045)*bx(sp,vec2(.12,.3),vec2(.57,.1),.0));
L=max(L,tp*ln(au-.63-.02*sin(d*2.),.0045)*bx(vec2(u,d),vec2(0.,1.45),vec2(1.,.5),.0));L=max(L,(1.-sd)*ln(d-1.955,.0045)*aa(.66-au));L=max(L,sd*ln(d-1.80,.004)*aa(h-.5)*aa(.75-h));L=max(L,sd*ln(d+1.80,.004)*aa(h-.45));
c*=1.-.93*L;gRo=mix(gRo,.8,L);gCc*=1.-L;
k=0.;for(int i=-1;i<=1;i+=2){vec2 q=vec2(u-float(i)*.33,d);k=max(k,bx(q,vec2(0.,1.33),vec2(.13,.15),.03));}k*=tp;float lv=smoothstep(.25,.75,abs(fract(d*18.)-.5)*2.);c=mix(c,mix(vec3(.004),vec3(.05),lv),k);gRo=mix(gRo,.6,k);gMe*=1.-k;
if(d>1.55){vec2 f=vec2(au,h);float fr=1.-tp;
 k=fr*bx(f,vec2(0.,.375),vec2(.47,.095),.05);float hx=smoothstep(.36,.44,hex(vec2(u,h)));c=mix(c,mix(vec3(.002),vec3(.06),hx),k);gRo=mix(gRo,.5,k);gMe*=1.-k;gCc*=1.-k;
 k=fr*bx(f,vec2(0.,.545),vec2(.44,.026),.02);c=mix(c,mix(vec3(.002),vec3(.05),hx),k);gRo=mix(gRo,.5,k);gCc*=1.-k;
 k=fr*bx(vec2(au-.25*(h-.36),h),vec2(.65,.36),vec2(.095,.10),.03);c=mix(c,vec3(.004),k);gRo=mix(gRo,.6,k);gMe*=1.-k;gCc*=1.-k;
 vec2 hq=vec2(au+.25*(h-.57),h-.16*(au-.6));float hl=bx(hq,vec2(.655,.575),vec2(.155,.058),.03)*step(.4,1.-n.y*.6);c=mix(c,vec3(.02,.022,.028),hl);gRo=mix(gRo,.05,hl);gMe*=1.-hl;
 float le=0.;for(int i=0;i<3;i++){vec2 q=hq-vec2(.565+float(i)*.09,.572);float r=length(q*vec2(1.,1.));le=max(le,1.-smoothstep(.022,.030,r));c=mix(c,vec3(.55),hl*ln(r-.036,.004));}float dr=bx(hq,vec2(.655,.527),vec2(.14,.006),.005);gEm+=hl*(le*mix(vec3(.75,.8,.9),vec3(9.,8.2,6.8),nt)+dr*mix(vec3(1.4),vec3(5.),nt));
 k=fr*ln(h-.255,.004);c*=1.-.8*k;}
if(d<-1.7){vec2 f=vec2(au,h);float fr=1.-tp;vec2 tq=vec2(au,h-.10*(au-.6));float tl=bx(tq,vec2(.625,.765),vec2(.185,.055),.03)*(1.-tp);c=mix(c,vec3(.09,.004,.006),tl);gRo=mix(gRo,.06,tl);gMe*=1.-tl;
 float ring=ln(bx(tq,vec2(.625,.765),vec2(.158,.032),.02)-.5,.45)*tl;float inr=bx(tq,vec2(.625,.765),vec2(.158,.032),.02)*(1.-bx(tq,vec2(.625,.765),vec2(.142,.017),.015))*tl;float cor=bx(tq,vec2(.625,.765),vec2(.10,.007),.005)*tl;gEm+=vec3(1.,.035,.02)*(inr*mix(1.3,3.6,nt)+cor*mix(.5,1.2,nt)+tl*.05*nt+brk*tl*2.);
 float bar=fr*bx(f,vec2(0.,.765),vec2(.43,.012),.008);c=mix(c,vec3(.01),fr*bx(f,vec2(0.,.765),vec2(.45,.03),.02));gEm+=vec3(1.,.035,.02)*bar*mix(.8,2.2,nt);
 k=fr*bx(f,vec2(0.,.375),vec2(.66,.075),.05);c=mix(c,vec3(.012),k);gRo=mix(gRo,.55,k);gMe*=1.-k;gCc*=1.-k;float fn=smoothstep(.35,.45,abs(fract(u*7.)-.5));c+=vec3(.05)*k*fn;
 k=fr*bx(f,vec2(0.,.565),vec2(.27,.065),.02);c=mix(c,vec3(.02),k);k=fr*bx(f,vec2(0.,.565),vec2(.235,.048),.01);c=mix(c,vec3(.86),k);gMe*=1.-k;float tx=bx(vec2(fract((u+.2)*10.),h),vec2(.5,.565),vec2(.27,.024),.02)*aa(.18-au)*(1.-bx(vec2(fract((u+.2)*10.),h),vec2(.5,.565+.01*sin(floor((u+.2)*10.)*4.)),vec2(.10,.010),.01));c=mix(c,vec3(.03),tx*k);
 k=fr*ln(h-.655,.004)*aa(.82-au);c*=1.-.9*k;for(int i=-1;i<=1;i+=2){float r=bx(vec2(u-float(i)*.70,h),vec2(0.,.44),vec2(.07,.016),.01);gEm+=fr*r*vec3(.5,.02,.01);}}
`}
diffuseColor.rgb=c;}`).replace('#include <roughnessmap_fragment>','float roughnessFactor=gRo;').replace('#include <metalnessmap_fragment>','float metalnessFactor=gMe;').replace('#include <emissivemap_fragment>','totalEmissiveRadiance+=gEm;').replace('#include <lights_physical_fragment>',o.simple?'#include <lights_physical_fragment>':'#include <lights_physical_fragment>\nmaterial.clearcoat*=gCc;');};m.customProgramCacheKey=()=>'car'+cab+(o.simple?1:0);return m};
 const add=(g,m,x,y,z,p)=>{const q=new THREE.Mesh(g,m);q.position.set(x||0,y||0,z||0);q.castShadow=q.receiveShadow=true;(p||car).add(q);return q};
 const B=add(orient(bodyGeo(),.55),paint(false)),K=add(orient(cabGeo(),.9),paint(true));for(const q of[B,K])q.material.side=THREE.FrontSide;
 const blk=mat({color:0x0b0c0f,roughness:.55,metalness:.1}),gls=mat({color:0x15171c,roughness:.25,metalness:.4,clearcoat:1}),bodyC=mat({color:o.main||0x1546d6,roughness:.3,metalness:.5,clearcoat:1,clearcoatRoughness:.04}),accC=mat({color:o.acc||0xffc21a,roughness:.3,metalness:.4,clearcoat:1}),alu=mat({color:0xb9bdc6,roughness:.25,metalness:1}),carb=mat({color:0x17181d,roughness:.35,metalness:.3,clearcoat:1});
 const rb=(w,h,d,r)=>{const s=new THREE.Shape,x=-w/2,y=-h/2;s.moveTo(x+r,y);s.lineTo(x+w-r,y);s.quadraticCurveTo(x+w,y,x+w,y+r);s.lineTo(x+w,y+h-r);s.quadraticCurveTo(x+w,y+h,x+w-r,y+h);s.lineTo(x+r,y+h);s.quadraticCurveTo(x,y+h,x,y+h-r);s.lineTo(x,y+r);s.quadraticCurveTo(x,y,x+r,y);const g=new THREE.ExtrudeGeometry(s,{depth:d,bevelEnabled:false,curveSegments:5});g.translate(0,0,-d/2);return g};
 // underside, wells
 add(new THREE.BoxGeometry(1.35,.22,3.9),blk,0,.33,0);add(new THREE.BoxGeometry(1.0,.4,3.6),blk,0,.5,0);
 // splitter, skirts, diffuser fins, mud flaps
 {const s=new THREE.Shape;s.moveTo(-.80,1.7);s.lineTo(-.80,1.92);s.quadraticCurveTo(-.55,2.13,0,2.17);s.quadraticCurveTo(.55,2.13,.80,1.92);s.lineTo(.80,1.7);const g=new THREE.ExtrudeGeometry(s,{depth:.022,bevelEnabled:false,curveSegments:20});g.rotateX(Math.PI/2);add(g,carb,0,.175,0)}
 for(const s of[-1,1]){add(new THREE.BoxGeometry(.07,.05,1.75),carb,s*.90,.20,0);for(const z of[1,-1]){const f=add(new THREE.BoxGeometry(.24,.24,.012),mat({color:0xe23a22,roughness:.7}),s*.80,.23,z*DW-.44);f.rotation.x=.12}add(new THREE.BoxGeometry(.012,.12,.3),carb,s*.22,.30,-2.02);add(new THREE.BoxGeometry(.012,.12,.3),carb,s*.45,.30,-1.99);
  // canards
  const cn=add(new THREE.BoxGeometry(.16,.01,.2),carb,s*.80,.40,1.86);cn.rotation.set(-.22,s*.45,s*.1);
  // mirrors
  const mr=new THREE.Group;mr.position.set(s*.90,1.0,.50);add(new THREE.SphereGeometry(1,24,16).scale(.115,.07,.075),bodyC,s*.03,0,0,mr);add(new THREE.PlaneGeometry(.17,.095).rotateY(Math.PI),mat({color:0x9fb4cc,metalness:1,roughness:.03}),s*.03,0,-.077,mr);add(new THREE.BoxGeometry(.13,.02,.035),blk,-s*.09,-.045,0,mr);car.add(mr);
  // handles
  add(rb(.02,.026,.17,.008),blk,s*.895,.775,-.27);
  // exhausts
  {const t=new THREE.Mesh(new THREE.CylinderGeometry(.052,.052,.22,28,1,true).rotateX(Math.PI/2),mat({color:0xc9ccd4,metalness:1,roughness:.18,side:THREE.DoubleSide}));t.position.set(s*.36,.345,-2.07);car.add(t);add(new THREE.CircleGeometry(.047,24).rotateY(Math.PI),new THREE.MeshBasicMaterial({color:0x050505}),s*.36,.345,-2.10);add(new THREE.TorusGeometry(.052,.006,8,28),alu,s*.36,.345,-2.18)}
  // bonnet pins, wipers
  add(new THREE.CylinderGeometry(.016,.016,.012,14),alu,s*.52,.79,1.80);const wp=add(new THREE.BoxGeometry(.52,.012,.016),blk,s*.25-.03,.945,.90);wp.rotation.set(.45,.10,.0);
 }
 // rear wing
 {const foil=(w,ch,th)=>{const s=new THREE.Shape;s.moveTo(-ch/2,0);s.bezierCurveTo(-ch*.45,th*1.2,ch*.1,th,ch/2,0);s.bezierCurveTo(ch*.1,-th*.1,-ch*.4,-th*.5,-ch/2,0);const g=new THREE.ExtrudeGeometry(s,{depth:w,bevelEnabled:false,curveSegments:14});g.translate(0,0,-w/2);g.rotateY(-Math.PI/2);return g};const w1=add(foil(1.62,.34,.035),carb,0,1.46,-1.93);w1.rotation.x=.13;const w2=add(foil(1.62,.14,.018),accC,0,1.535,-2.10);w2.rotation.x=.5;
  for(const s of[-1,1]){const p=new THREE.Shape;p.moveTo(-.25,-.10);p.lineTo(.20,-.10);p.lineTo(.24,.02);p.lineTo(.10,.13);p.lineTo(-.25,.15);const g=new THREE.ExtrudeGeometry(p,{depth:.014,bevelEnabled:false});g.rotateY(-Math.PI/2);add(g,bodyC,s*.815+.007,1.47,-1.97);const q=new THREE.Shape;q.moveTo(-.10,0);q.lineTo(.14,0);q.lineTo(.03,.46);q.lineTo(-.08,.46);const g2=new THREE.ExtrudeGeometry(q,{depth:.016,bevelEnabled:false});g2.rotateY(-Math.PI/2);add(g2,carb,s*.42+.008,.99,-1.86)}
 }
 // roof scoop and aerial
 {const g=shell(16,20,(a,b)=>{const z=mix(-.42,.02,a),x=(b*2-1),k=ss(0,1,a);return [x*mix(.10,.17,k),1.43+mix(.0,.085,k)*Math.pow(1-Math.pow(Math.abs(x),4),.5)+.01,z]});g.computeVertexNormals();const m=bodyC.clone();m.side=THREE.DoubleSide;add(g,m);add(new THREE.BoxGeometry(.30,.065,.01),new THREE.MeshBasicMaterial({color:0x030303}),0,1.462,.0);const a=add(new THREE.CylinderGeometry(.003,.005,.36,6),blk,.3,1.58,-.75);a.rotation.x=-.5}
 // wheels
 const tyre=(()=>{const p=[[.215,-.115],[.235,-.122],[.30,-.128],[.325,-.118],[.341,-.098],[.345,-.07],[.345,.07],[.341,.098],[.325,.118],[.30,.128],[.235,.122],[.215,.115]].map(q=>new THREE.Vector2(q[0],q[1]));return new THREE.LatheGeometry(p,SEG<.5?28:SEG<1?44:72).rotateZ(Math.PI/2)})(), rim=(()=>{const p=[[.228,-.115],[.238,-.12],[.236,-.105],[.205,-.09],[.20,.02],[.212,.085],[.236,.108],[.24,.121],[.229,.118]].map(q=>new THREE.Vector2(q[0],q[1]));return new THREE.LatheGeometry(p,SEG<.5?28:SEG<1?44:72).rotateZ(Math.PI/2)})();
 const rimM=mat({color:o.rim||0xd8a640,metalness:.95,roughness:.22,clearcoat:1,side:THREE.DoubleSide}),tyM=mat({color:0x101114,roughness:.88});
 const treads=(()=>{const l=[];for(let i=0;i<(SEG<.5?24:60);i++)for(const s of[-1,1]){const g=new THREE.BoxGeometry(.085,.007,.02);g.rotateY(s*.5);g.translate(s*.056,.3465,0);g.rotateX(i/60*6.2832);l.push(g)}return BU.mergeGeometries(l)})();
 const letter=canv(1024,1024,(g,w)=>{g.clearRect(0,0,w,w);g.translate(512,512);g.fillStyle='#e9e6da';g.font='900 74px Arial';g.textAlign='center';for(const [t,a0] of[['DUSTLINE',0],['GECKO GRIP',Math.PI]]){[...t].forEach((c,i)=>{g.save();g.rotate(a0+(i-(t.length-1)/2)*.155);g.fillText(c,0,-398);g.restore()})}});
 for(const z of[DW,-DW])for(const s of[-1,1]){const w=new THREE.Group,sp=new THREE.Group;w.position.set(s*.815,RW,z);if(z>0)w.rotation.y=o.steer||0;add(tyre,tyM,0,0,0,sp);add(treads,tyM,0,0,0,sp);add(rim,rimM,0,0,0,sp).scale.x=s;
  for(let i=0;i<10;i++){const a=i/10*6.2832,q=new THREE.Shape;q.moveTo(-.017,.03);q.lineTo(.017,.03);q.lineTo(.011,.225);q.lineTo(-.011,.225);const g=new THREE.ExtrudeGeometry(q,{depth:.018,bevelEnabled:true,bevelSize:.004,bevelThickness:.004,bevelSegments:2});g.translate(0,0,-.009);g.rotateY(Math.PI/2);const p=g.attributes.position;for(let k=0;k<p.count;k++){const r=p.getY(k);p.setX(k,p.getX(k)+.075-.05*Math.pow(1-r/.23,1.6))}g.rotateX(a);g.scale(s,1,1);add(g,rimM,0,0,0,sp)}
  add(new THREE.CylinderGeometry(.045,.05,.03,24).rotateZ(Math.PI/2),rimM,s*.04,0,0,sp);add(new THREE.CylinderGeometry(.026,.026,.012,6).rotateZ(Math.PI/2),mat({color:0xe23a22,metalness:.6,roughness:.3}),s*.06,0,0,sp);for(let i=0;i<5;i++)add(new THREE.CylinderGeometry(.006,.006,.012,8).rotateZ(Math.PI/2),alu,s*.056,Math.cos(i*1.2566)*.034,Math.sin(i*1.2566)*.034,sp);
  const lm=new THREE.Mesh(new THREE.RingGeometry(.245,.335,72).rotateY(s*Math.PI/2),new THREE.MeshStandardMaterial({map:letter,transparent:true,roughness:.8,color:0xffffff}));{const u=lm.geometry.attributes.uv,p=lm.geometry.attributes.position;for(let i=0;i<u.count;i++)u.setXY(i,.5-s*p.getZ(i)/.335*.44*1,.5+p.getY(i)/.335*.44)}lm.position.x=s*.1295;sp.add(lm);
  add(new THREE.CylinderGeometry(.165,.165,.022,48).rotateZ(Math.PI/2),mat({color:0x8c9098,metalness:1,roughness:.32}),-s*.015,0,0,w);add(new THREE.CylinderGeometry(.08,.08,.03,24).rotateZ(Math.PI/2),blk,-s*.012,0,0,w);{const c=add(rb(.07,.16,.075,.02),mat({color:0xe0241c,roughness:.35,clearcoat:1}),-s*.012,.03,z>0?-.135:.135,w)}
  sp.rotation.x=.37+z+s*.2;w.add(sp);wheels.push({w,sp,front:z>0});
  const wl=new THREE.Mesh(new THREE.CylinderGeometry(RA+.012,RA+.012,.44,40,1,true,WL0,Math.PI*1.25).rotateZ(Math.PI/2),new THREE.MeshStandardMaterial({color:0x07080a,roughness:1,side:THREE.DoubleSide}));wl.position.set(s*.66,RW,z);car.add(wl);car.add(w)}
 if(o.bake)bake(car,wheels);car.userData={wheels,brk};return car}

// everything that moves together and wears one material becomes one mesh: a few draws in place of a few hundred
function bake(car,wheels){const nodes=[car,...wheels.flatMap(q=>[q.w,q.sp])],stop=new Set(nodes);for(const n of nodes){n.updateMatrixWorld(true);const inv=n.matrixWorld.clone().invert(),by=new Map,rm=[];const go=(o)=>{for(const c of o.children){if(stop.has(c))continue;if(c.isMesh){const k=c.material;const key=k.isMeshPhysicalMaterial||k.isMeshStandardMaterial||k.isMeshBasicMaterial?[k.type,k.color.getHex(),k.roughness,k.metalness,k.side,k.map?k.uuid:'',k.onBeforeCompile.toString().length>40?k.uuid:'',k.transparent].join():k.uuid;if(!by.has(key))by.set(key,{m:k,l:[]});let g=c.geometry.clone();g.applyMatrix4(inv.clone().multiply(c.matrixWorld));if(!k.map)g.deleteAttribute('uv');g=g.index?g.toNonIndexed():g;by.get(key).l.push(g);if(c.matrixWorld.determinant()<0){const p=g.attributes;for(const a in p){const t=p[a],s=t.itemSize,A=t.array;for(let i=0;i<t.count;i+=3)for(let j=0;j<s;j++){const x=A[(i+1)*s+j];A[(i+1)*s+j]=A[(i+2)*s+j];A[(i+2)*s+j]=x}}}rm.push(c)}go(c)}};go(n);for(const c of rm)c.parent.remove(c);for(const {m,l} of by.values()){const q=new THREE.Mesh(BU.mergeVertices(BU.mergeGeometries(l),1e-4),m);q.castShadow=!m.transparent;q.receiveShadow=true;n.add(q)}}
 for(const n of nodes)for(const c of[...n.children])if(c.isGroup&&!stop.has(c))n.remove(c)}
