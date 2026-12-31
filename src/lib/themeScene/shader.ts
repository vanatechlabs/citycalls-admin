import { FESTIVAL_SCENES, MORE_PROPS } from './festivalScenes';

export const SCENE_IDS = {
  podium: 0, diyas: 1, tree: 2, mirrorball: 3, gulal: 4, dome: 5, kites: 6, arch: 7, rakhi: 8, matki: 9, modak: 10, lamp: 11, garba: 12,
  midnight: 13, skyline: 14, cottage: 15, bonfire: 16, pongal: 17, flypast: 18, redfort: 19, pichkari: 20, crescent: 21, thali: 22, jhula: 23, dhol: 24,
  boat: 25, bow: 26, kandil: 27, dhunuchi: 28, sieve: 29, ghat: 30, pavilion: 31, trishul: 32, dhwaja: 33,
} as const;
export type SceneName = keyof typeof SCENE_IDS;

export const VERTEX_SHADER = '#version 300 es\nin vec2 a;void main(){gl_Position=vec4(a,0.,1.);}';

const UNIFORMS = `
precision highp float;
uniform vec2 uRes;
uniform float uTime;
uniform vec3 uTop;
uniform vec3 uBottom;
uniform vec3 uAccent;
uniform vec3 uTag;
uniform vec4 uFx;
uniform vec4 uMat;
uniform vec4 uGrade;
uniform vec3 uShadowTint;
uniform vec3 uHighTint;
uniform vec4 uParty;
`;
// uFx:    x geometry detail, y reflections, z bloom, w fog (each 0 = off … 1)
// uMat:   x PBR on (0/1), y material (0 gold 1 brass 2 silver 3 copper 4 marble 5 clay), z shine 0…1, w steps scale
// uGrade: x grading on (0/1), y exposure, z contrast, w saturation
// uParty: x celebration (0 off, else its place in CELEBRATIONS), y amount 0…1, z the year for the New Year scene
// KIND is the same number as uParty.x, fixed at compile time: building all the
// celebrations into every scene doubles its start-up time. A build that
// compiles ahead of time can define KIND as uParty.x instead.

const HELPERS = `
#define PI 3.14159265
float hash1(float n){return fract(sin(n*12.9898)*43758.5453);}
float hash3(vec3 p){p=fract(p*0.3183099+0.1);p*=17.0;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float noise(vec3 x){
  vec3 i=floor(x);vec3 f=fract(x);f=f*f*(3.0-2.0*f);
  return mix(mix(mix(hash3(i),hash3(i+vec3(1,0,0)),f.x),mix(hash3(i+vec3(0,1,0)),hash3(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(hash3(i+vec3(0,0,1)),hash3(i+vec3(1,0,1)),f.x),mix(hash3(i+vec3(0,1,1)),hash3(i+vec3(1,1,1)),f.x),f.y),f.z);
}
float fbm(vec3 p){return 0.6*noise(p)+0.3*noise(p*2.1+3.1)+0.1*noise(p*4.3+7.7);}
vec2 rot(vec2 p,float a){float c=cos(a);float s=sin(a);return vec2(c*p.x-s*p.y,s*p.x+c*p.y);}
float smin(float a,float b,float k){float h=max(k-abs(a-b),0.0)/k;return min(a,b)-h*h*k*0.25;}
float sdBox(vec3 p,vec3 b,float r){vec3 q=abs(p)-b+r;return length(max(q,0.0))+min(max(q.x,max(q.y,q.z)),0.0)-r;}
float sdCyl(vec3 p,float r,float h){vec2 d=vec2(length(p.xz)-r,abs(p.y)-h);return min(max(d.x,d.y),0.0)+length(max(d,0.0));}
float sdTorus(vec3 p,float r,float t){return length(vec2(length(p.xz)-r,p.y))-t;}
float sdCapsule(vec3 p,vec3 a,vec3 b,float r){vec3 pa=p-a;vec3 ba=b-a;return length(pa-ba*clamp(dot(pa,ba)/dot(ba,ba),0.0,1.0))-r;}
float sdEll(vec3 p,vec3 r){float k=length(p/r);return k*(k-1.0)/max(length(p/(r*r)),0.0001);}
vec2 ring(vec2 p,float n){float a=2.0*PI/n;float t=atan(p.y,p.x);t=mod(t+a*0.5,a)-a*0.5;return length(p)*vec2(cos(t),sin(t));}
float ringId(vec2 p,float n){return floor(atan(p.y,p.x)/(2.0*PI)*n+0.5);}
vec2 put(vec2 r,float d,float m){return mix(r,vec2(d,m),step(d,r.x));}
vec3 hue(float h){return clamp(0.52+0.5*cos(6.28318*(h+vec3(0.0,0.33,0.67))),0.02,1.0);}
vec3 near(vec3 a,vec3 b){return mix(b,a,step(dot(a,a),dot(b,b)));}
`;

// Small props several scenes share.
const PROPS = `
vec2 diya(vec2 r,vec3 p,float s,float t){
  p/=s;
  float a=atan(p.x,p.z);float R=length(p.xz);
  float sp=1.0+0.26*exp(-a*a*5.0);
  float flute=cos(a*18.0)*0.009*uFx.x*smoothstep(0.0,0.12,p.y);
  float outer=length(vec2(R/sp,(p.y-0.27)*1.3))-0.345+flute;
  float inner=length(vec2(R/sp,(p.y-0.33)*1.3))-0.315;
  r=put(r,max(max(outer,-inner),p.y-0.25)*0.62*s,1.0);
  r=put(r,(sdCyl(p-vec3(0,0.015,0),0.17,0.02)-0.01)*s,1.0);
  r=put(r,(sdCyl(p-vec3(0,0.17,0),0.27,0.006))*s,17.0);
  if(uFx.x>0.02&&p.y>0.1){vec2 q=ring(p.xz/sp,26.0);r=put(r,(length(vec3(q.x-0.335,p.y-0.245,q.y))-0.02)*s*0.8,3.0);}
  vec3 f=p-vec3(sin(t*7.0+s*9.0)*0.008*smoothstep(0.3,0.5,p.y),0.36,0.33);
  r=put(r,(sdEll(f*vec3(1.0+max(f.y,0.0)*5.0,1.0,1.0+max(f.y,0.0)*5.0),vec3(0.05,0.13+0.012*sin(t*11.0+s*20.0),0.05)))*s*0.5,5.0);
  return r;
}
vec2 gift(vec2 r,vec3 p,float s,float id){
  p/=s;p.xz=rot(p.xz,0.5+s);p.y-=0.2;
  r=put(r,min(sdBox(p,vec3(0.2),0.015),sdBox(p-vec3(0,0.17,0),vec3(0.215,0.045,0.215),0.012))*s,id);
  r=put(r,min(sdBox(p,vec3(0.035,0.222,0.222),0.005),sdBox(p,vec3(0.222,0.222,0.035),0.005))*s,1.0);
  if(uFx.x>0.02){vec3 b=p-vec3(0,0.26,0);b.x=abs(b.x);b-=vec3(0.07,0.02,0);b.xy=rot(b.xy,-0.6);
    r=put(r,(length(vec2(length(b.xy*vec2(1.0,1.6))-0.06,b.z))-0.016)*s*0.7,1.0);}
  return r;
}
float marigold(vec3 p,float s){
  p/=s;float a=atan(p.x,p.z);float e=acos(clamp(p.y/max(length(p),0.001),-1.0,1.0));
  return (length(p)-0.2+uFx.x*0.022*sin(a*13.0+floor(e*7.0)*1.7)*sin(e*22.0))*s*0.55;
}
float star5(vec2 p,float r){
  float a=mod(atan(p.x,p.y)+PI/5.0,2.0*PI/5.0)-PI/5.0;
  p=length(p)*vec2(abs(sin(a)),cos(a));
  vec2 n=normalize(vec2(0.62,0.42));
  return dot(p-vec2(0.0,r),vec2(n.x,n.y));
}
`;

// One block per scene: map() = the objects, glowAt() = vector to the nearest
// light source (drives point light, bloom and lit fog), floorArt() = rangoli.
const SCENES = `
#if SCENE==0
vec3 tilt(vec3 p,float t){p-=vec3(0,0.82,0);p.xy=rot(p.xy,0.42+0.1*sin(t*0.6));p.yz=rot(p.yz,0.35*sin(t*0.45));return p;}
vec2 map(vec3 p,float t){
  vec2 r=vec2(9.0,0.0);
  float fl=cos(atan(p.x,p.z)*36.0)*0.007*uFx.x;
  r=put(r,sdCyl(p-vec3(0,0.2,0),0.5+fl,0.2)-0.012,4.0);
  r=put(r,sdCyl(p-vec3(0,0.41,0),0.53,0.012)-0.008,1.0);
  vec3 b=p-vec3(0,0.82,0);
  float eng=uFx.x*0.007*smoothstep(0.55,0.95,cos(b.y*52.0));
  r=put(r,length(b)-0.27+eng,1.0);
  vec3 q=tilt(p,t);
  r=put(r,sdTorus(q,0.46,0.017),6.0);
  vec3 l=p-vec3(-1.12,0.0,-0.1);
  r=put(r,sdCyl(l-vec3(0,0.13,0),0.36+cos(atan(l.x,l.z)*30.0)*0.006*uFx.x,0.13)-0.01,4.0);
  vec3 c=l-vec3(0,0.5+0.03*sin(t),0);c.xz=rot(c.xz,t*0.4);c.xy=rot(c.xy,0.6);
  float cube=sdBox(c,vec3(0.16),0.03);
  if(uFx.x>0.02)cube=max(cube,-(length(c)-0.2));
  r=put(r,cube,2.0);
  r=put(r,length(c)-0.1*uFx.x,1.0);
  vec3 g=p-vec3(1.12,0.0,-0.1);
  r=put(r,sdCyl(g-vec3(0,0.09,0),0.38+cos(atan(g.x,g.z)*30.0)*0.006*uFx.x,0.09)-0.01,4.0);
  vec3 k=g-vec3(0,0.44+0.03*cos(t*1.1),0);k.yz=rot(k.yz,1.1);k.xy=rot(k.xy,t*0.35);
  float tw=uFx.x*0.02*cos(atan(k.x,k.z)*10.0+atan(k.y,length(k.xz)-0.17)*3.0);
  r=put(r,(sdTorus(k,0.17,0.075)+tw)*0.7,3.0);
  return r;
}
vec3 glowAt(vec3 p,float t){vec3 q=tilt(p,t);vec2 h=normalize(q.xz+0.0001)*0.46;vec3 d=vec3(h.x,0,h.y)-q;d.yz=rot(d.yz,-0.35*sin(t*0.45));d.xy=rot(d.xy,-(0.42+0.1*sin(t*0.6)));return d;}
vec3 glowCol(vec3 p,float t){return uAccent*1.1+0.06;}
vec4 floorArt(vec2 p){return vec4(0);}
#endif

#if SCENE==1
vec2 map(vec3 p,float t){
  vec2 r=vec2(9.0,0.0);
  float k=clamp(floor(p.x/0.94+0.5),-2.0,2.0);float s=1.42-0.27*abs(k);
  r=diya(r,p-vec3(k*0.94,0,-0.14*abs(k)),s,t+k);
  r=put(r,marigold(vec3(abs(abs(p.x)-0.94)-0.47,p.y-0.09,p.z-0.6),0.46),16.0);
  return r;
}
vec3 glowAt(vec3 p,float t){float k=clamp(floor(p.x/0.94+0.5),-2.0,2.0);float s=1.42-0.27*abs(k);return vec3(k*0.94,0.38*s,-0.14*abs(k)+0.33*s)-p;}
vec3 glowCol(vec3 p,float t){return vec3(1.0,0.5,0.14)*(0.9+0.1*sin(t*9.0+floor(p.x/0.94+0.5)*3.0));}
vec4 floorArt(vec2 p){
  p-=vec2(0,0.25);float R=length(p);float a=atan(p.y,p.x);
  float e=R-0.95-0.13*abs(cos(a*8.0));float f=R-0.62-0.1*cos(a*12.0);
  vec3 c=e<0.0?uAccent:uTag;c=f<0.0?vec3(0.9,0.08,0.25):c;
  float line=smoothstep(0.022,0.008,abs(e))+smoothstep(0.02,0.007,abs(f))+smoothstep(0.02,0.007,abs(R-1.12));
  float dots=smoothstep(0.03,0.018,length(vec2(R-1.26,(mod(a+0.0982,0.19635)-0.098175)*R)));
  return vec4(mix(c,vec3(1.0,0.95,0.85),clamp(line+dots,0.0,1.0)),max(smoothstep(0.02,0.0,e)*0.8,clamp(line+dots,0.0,1.0)));
}
#endif

#if SCENE==2
float pine(vec3 p,float s){
  p/=s;float y=(p.y-0.16)/1.12;float ly=fract(clamp(y,0.0,0.999)*4.0);float a=atan(p.x,p.z);
  float R=mix(0.52,0.09,clamp(y,0.0,1.0))*(1.0-0.42*ly);
  R+=uFx.x*(0.028*cos(a*16.0+floor(y*4.0)*1.3)+0.02*(noise(p*26.0)-0.5));
  return max((length(p.xz)-R)*0.5,(abs(y-0.5)-0.5)*1.0)*s;
}
vec3 bulb(vec3 p,out float id){
  float i=clamp(floor((p.y-0.16)/0.28+0.5),0.0,3.0);float n=11.0-i*2.0;
  float k=floor(atan(p.x,p.z)/(2.0*PI)*n+0.5);float a=k*2.0*PI/n;
  float R=mix(0.52,0.12,i/3.6)*0.98;id=i*7.0+mod(k,n);
  return vec3(sin(a)*R,0.19+i*0.28,cos(a)*R)-p;
}
vec2 map(vec3 p,float t){
  vec2 r=vec2(9.0,0.0);
  float far=step(0.95,abs(p.x)-0.3*p.z);vec3 q=mix(p,vec3(abs(p.x)-1.55,p.y,p.z+0.75),far);
  r=put(r,pine(q,mix(1.0,0.72,far)),7.0);
  r=put(r,sdCyl(q-vec3(0,0.08,0),0.07,0.1),12.0);
  float id;vec3 b=bulb(p,id);
  if(uFx.x>0.02||mod(id,2.0)<0.5)r=put(r,length(b)-0.045,mod(id,3.0)<0.5?14.0+hash1(id)*0.99:(mod(id,3.0)<1.5?1.0:8.0+hash1(id)*0.99));
  vec3 s=p-vec3(0,1.36,0);s.xz=rot(s.xz,0.5*sin(t*0.7));
  r=put(r,max(star5(s.xy,0.13),abs(s.z)-0.035*(1.0-length(s.xy)*4.0))*0.6,5.0);
  vec4 w=mix(vec4(-0.85,0.35,1.05,2.0),mix(vec4(0.82,0.4,0.95,3.0),vec4(1.32,0.15,0.7,4.0),step(1.08,p.x)),step(0.0,p.x));
  r=gift(r,p-vec3(w.x,0,w.y),w.z,w.w);
  return r;
}
vec3 glowAt(vec3 p,float t){float id;vec3 b=bulb(p,id);vec3 s=vec3(0,1.36,0.03)-p;return near(s*0.62,b)==b?b:s;}
vec3 glowCol(vec3 p,float t){return mix(vec3(1.0,0.62,0.3)*0.2,vec3(1.0,0.72,0.28),smoothstep(0.35,0.1,length(vec3(0,1.36,0.03)-p)));}
vec4 floorArt(vec2 p){float n=noise(vec3(p*3.0,0.0));return vec4(vec3(0.82,0.88,0.96)*(0.8+0.25*n),0.55*smoothstep(1.7,0.3,length(p*vec2(0.62,1.0))+n*0.4));}
#endif

#if SCENE==3
vec3 orb(vec3 p,float t){float n=7.0;float k=floor((atan(p.z,p.x)-t*0.25)/(2.0*PI)*n+0.5);float a=k*2.0*PI/n+t*0.25;return vec3(cos(a)*1.45,0.5+0.3*sin(k*2.3+t*0.8),sin(a)*0.85);}
vec2 map(vec3 p,float t){
  vec2 r=vec2(9.0,0.0);
  vec3 b=p-vec3(0,0.78,0);b.xz=rot(b.xz,t*0.3);
  float a=atan(b.x,b.z);float e=asin(clamp(b.y/max(length(b),0.001),-1.0,1.0));
  float g=max(smoothstep(0.82,1.0,abs(sin(a*14.0))),smoothstep(0.82,1.0,abs(sin(e*14.0))));
  r=put(r,length(b)-0.47+uFx.x*0.01*g,10.0);
  r=put(r,sdCyl(p-vec3(0,1.6,0),0.012,0.4),1.0);r=put(r,sdCyl(p-vec3(0,1.26,0),0.06,0.03)-0.008,1.0);
  vec3 o=orb(p,t);float k=floor((atan(p.z,p.x)-t*0.25)/(2.0*PI)*7.0+0.5);
  r=put(r,(length(p-o)-0.075)*0.8,14.0+hash1(mod(k,7.0)+3.0)*0.99);
  float d=abs(p.x);
  r=put(r,sdCyl(vec3(d-1.28,p.y-0.2,p.z+0.35),0.11+0.03*uFx.x*cos(p.y*30.0),0.2)-0.01,1.0);
  r=put(r,length(vec3(d-1.28,p.y-0.52,p.z+0.35))-0.15,8.0+0.12);
  return r;
}
vec3 glowAt(vec3 p,float t){return orb(p,t)-p;}
vec3 glowCol(vec3 p,float t){float k=floor((atan(p.z,p.x)-t*0.25)/(2.0*PI)*7.0+0.5);return hue(hash1(mod(k,7.0)+3.0))*0.7;}
vec4 floorArt(vec2 p){
  float a=atan(p.y,p.x)+uTime*0.15;float R=length(p);vec2 q=vec2(a*11.0/PI,log(R+0.2)*5.0);
  float d=smoothstep(0.3,0.1,length(fract(q)-0.5));return vec4(hue(hash1(dot(floor(q),vec2(3.1,7.7))))*1.2,d*0.75);
}
#endif

#if SCENE==4
vec2 map(vec3 p,float t){
  vec2 r=vec2(9.0,0.0);
  float k=clamp(floor(p.x/0.82+0.5),-2.0,2.0);float s=1.12-0.13*abs(k);
  vec3 q=(p-vec3(k*0.82,0,-0.12*abs(k)+0.1*mod(k,2.0)))/s;
  float a=atan(q.x,q.z);float R=length(q.xz);
  float o=length(vec2(R,(q.y-0.3)*1.15))-0.36+cos(a*20.0)*0.007*uFx.x;float n=length(vec2(R,(q.y-0.36)*1.15))-0.34;
  r=put(r,max(max(o,-n),q.y-0.28)*0.7*s,1.0);
  r=put(r,(sdTorus(q-vec3(0,0.28,0),0.35,0.017)+uFx.x*0.006*cos(a*40.0))*0.8*s,1.0);
  r=put(r,(sdCyl(q-vec3(0,0.012,0),0.17,0.015)-0.01)*s,1.0);
  float m=sdEll(q-vec3(0,0.24,0),vec3(0.33,0.34-0.1*R,0.33));m+=uFx.x*0.05*(fbm(q*9.0+k*5.0)-0.5);m=max(m,0.24-q.y);
  r=put(r,m*0.6*s,20.0+(k+2.0)*0.19);
  return r;
}
vec3 glowAt(vec3 p,float t){vec3 c=vec3(floor(p.x/1.1+0.5)*1.1,1.05+0.16*sin(t*0.7+floor(p.x/1.1+0.5)*2.0),-0.5);return c-p;}
vec3 glowCol(vec3 p,float t){return hue(0.93+floor(p.x/1.1+0.5)*0.23)*0.55;}
vec4 floorArt(vec2 p){float n=fbm(vec3(p*2.2,1.0));float h=fbm(vec3(p*1.1+9.0,4.0));return vec4(hue(h*2.4),smoothstep(0.42,0.66,n)*0.85);}
#endif

#if SCENE==5
vec3 lant(vec3 p,float t){float s=p.x<0.0?-1.0:1.0;return vec3(s*(1.5+0.03*sin(t*0.9+s)),0.98,0.1);}
vec2 map(vec3 p,float t){
  vec2 r=vec2(9.0,0.0);
  vec3 b=p-vec3(0,0.28,-0.15);
  float body=sdBox(b,vec3(0.72,0.28,0.32),0.015);
  float ax=b.x-0.44*clamp(floor(b.x/0.44+0.5),-1.0,1.0);
  float ar=max(length(vec2(ax,max(b.y-0.02,0.0)*0.8))-0.14,-(b.y+0.4));
  body=max(body,-max(ar,-(b.z-0.12)));
  r=put(r,body,4.0);
  r=put(r,sdBox(b-vec3(0,-0.02,0.1),vec3(0.6,0.2,0.01),0.0),6.0);
  if(uFx.x>0.02){r=put(r,sdBox(b-vec3(0,0.29,0),vec3(0.75,0.018,0.35),0.006),1.0);
    r=put(r,length(vec3(mod(b.x+0.06,0.12)-0.06,b.y-0.33,b.z-0.3))-0.026+max(abs(b.x)-0.74,0.0),1.0);
    r=put(r,max(abs(ar)-0.014,abs(b.z-0.325)-0.012),1.0);}
  vec3 d=p-vec3(0,0.62,-0.15);
  r=put(r,sdCyl(d,0.34,0.06)-0.008,4.0);
  float a=atan(d.x,d.z);vec3 o=d-vec3(0,0.26,0);
  float dome=smin(sdEll(o,vec3(0.39,0.31,0.39)),length(vec2(length(o.xz)+max(o.y-0.24,0.0)*0.24,max(abs(o.y-0.3)-0.13,0.0)))-0.035,0.2);
  r=put(r,max(dome+uFx.x*0.012*cos(a*18.0),-(d.y-0.04))*0.7,1.0);
  vec3 c=p-vec3(0,1.42,-0.15);
  float cr=max(length(c.xy)-0.1,-(length(c.xy-vec2(0.035,0.035))-0.083));
  r=put(r,max(cr,abs(c.z)-0.014)*0.8,6.0);
  vec3 m=vec3(abs(p.x)-1.02,p.y,p.z+0.25);
  r=put(r,sdCyl(m-vec3(0,0.48,0),0.075+uFx.x*0.006*cos(atan(m.x,m.z)*10.0),0.48),4.0);
  r=put(r,sdCyl(m-vec3(0,0.72,0),0.11,0.014)-0.006,1.0);r=put(r,sdCyl(m-vec3(0,0.97,0),0.1,0.014)-0.006,1.0);
  r=put(r,sdEll(m-vec3(0,1.05,0),vec3(0.085,0.12,0.085))*0.8,1.0);r=put(r,sdCapsule(m,vec3(0,1.1,0),vec3(0,1.25,0),0.008),1.0);
  vec3 L=p-lant(p,t);
  r=put(r,sdEll(L,vec3(0.105,0.15,0.105))*0.8,6.0);
  if(uFx.x>0.02){vec2 rb=ring(L.xz,8.0);r=put(r,max(abs(length(vec3(rb.x,L.y*0.7,rb.y))-0.112)-0.007,abs(rb.y)-0.009)*0.8,1.0);}
  r=put(r,sdCyl(L-vec3(0,0.15,0),0.06,0.018)-0.006,1.0);r=put(r,sdCyl(L+vec3(0,0.15,0),0.055,0.018)-0.006,1.0);
  r=put(r,sdCapsule(L,vec3(0,0.16,0),vec3(0,1.2,0),0.006),1.0);
  return r;
}
vec3 glowAt(vec3 p,float t){return near(near(vec3(0,1.42,-0.13)-p,lant(p,t)-p),vec3(clamp(p.x,-0.45,0.45),0.22,0.16)-p);}
vec3 glowCol(vec3 p,float t){return mix(uAccent,vec3(1.0,0.62,0.22),0.55)*0.75;}
vec4 floorArt(vec2 p){
  vec2 q=abs(fract(p*1.7+0.5)-0.5);float s=max(max(q.x,q.y),(q.x+q.y)*0.7071);float s2=abs(s-0.27);
  return vec4(uAccent,smoothstep(0.022,0.008,s2)*0.75*smoothstep(2.4,0.5,length(p)));
}
#endif

#if SCENE==6
vec2 kite(vec2 r,vec3 p,float s,float id,float t){
  p/=s;p.xy=rot(p.xy,0.35*sin(id*2.0)+0.12*sin(t*0.9+id));p.xz=rot(p.xz,0.4*sin(t*0.6+id*1.7));p.z+=0.35*p.x*p.x;
  float d=(abs(p.x)*0.76+abs(p.y)*0.65-0.27);
  float inr=(abs(p.x)*0.76+abs(p.y)*0.65-0.13);
  r=put(r,max(d,abs(p.z)-0.008)*0.7*s,inr<0.0?4.0:(p.x*p.y>0.0?8.0+fract(id*0.37)*0.99:8.0+fract(id*0.37+0.42)*0.99));
  if(uFx.x>0.02){r=put(r,max(sdCapsule(p,vec3(0,-0.42,0.012),vec3(0,0.42,0.012),0.008),-9.0)*s*0.8,12.0);
    r=put(r,(length(vec2(p.y-0.2+p.x*p.x*1.3,p.z-0.014))-0.008+max(abs(p.x)-0.32,0.0))*s*0.7,12.0);
    r=put(r,(max(abs(d)-0.007,abs(p.z)-0.013))*0.7*s,1.0);}
  float y=-p.y-0.42;float w=0.06*sin(y*9.0-t*3.0+id)*y;
  r=put(r,(length(vec2(p.x-w,p.z))-0.006+max(max(-y,y-0.62),0.0))*0.7*s,4.0);
  float c=clamp(floor(y/0.13+0.5),1.0,4.0)*0.13;vec3 b=vec3(p.x-0.06*sin(c*9.0-t*3.0+id)*c,-p.y-0.42-c,p.z);
  r=put(r,(abs(b.x)*0.5+abs(b.y)-0.045+max(abs(b.z)-0.01,0.0))*0.6*s,3.0);
  return r;
}
vec2 map(vec3 p,float t){
  vec2 r=vec2(9.0,0.0);
  float k=clamp(floor(p.x/1.22+0.5),-1.0,1.0);
  r=kite(r,p-vec3(k*1.22,0.98-0.02*abs(k)+0.05*sin(t*0.8+k*2.0),-0.28*abs(k)),0.92-0.22*abs(k),2.0+k*1.15,t);
  vec3 c=p-vec3(0.62,0.2,0.45);c.xz=rot(c.xz,0.5);vec3 q=c.yxz;
  r=put(r,sdCyl(q,0.12+uFx.x*0.008*cos(q.y*150.0),0.2)*0.8,8.0+0.95);
  q.y=abs(q.y)-0.215;r=put(r,sdCyl(q,0.2,0.012)-0.006,1.0);r=put(r,sdCyl(q-vec3(0,0.12,0),0.022,0.12)-0.006,12.0);
  vec3 l=p-vec3(-0.62,0.0,0.4);
  r=put(r,min(min(length(l-vec3(0,0.11,0)),length(l-vec3(0.22,0.1,0.06))),length(l-vec3(0.11,0.26,0.02)))-0.105+uFx.x*0.008*noise(l*40.0),21.0);
  return r;
}
vec3 glowAt(vec3 p,float t){return vec3(-0.55,1.2,-1.5)-p;}
vec3 glowCol(vec3 p,float t){return vec3(1.0,0.68,0.26)*1.9;}
vec4 floorArt(vec2 p){return vec4(0);}
#endif

#if SCENE==7
vec2 map(vec3 p,float t){
  vec2 r=vec2(9.0,0.0);
  vec3 b=p-vec3(0,0.56,-0.1);
  float g=uFx.x*0.006*smoothstep(0.85,1.0,abs(sin(b.y*24.0)));
  float w=sdBox(b,vec3(0.5,0.56,0.2),0.008)+g;
  float o=max(length(vec2(b.x,max(b.y-0.1,0.0)))-0.23,-9.0);
  w=max(w,-o);
  if(uFx.x>0.02){float s=length(vec2(b.z,max(b.y+0.12,0.0)))-0.1;w=max(w,-s);
    w=max(w,-(sdBox(vec3(abs(b.x)-0.37,b.y-0.02,b.z-0.2),vec3(0.075,0.24,0.02),0.0)));}
  r=put(r,w*0.9,18.0);
  r=put(r,sdBox(b-vec3(0,0.6,0),vec3(0.57,0.032,0.26),0.008),18.0);
  r=put(r,sdBox(b-vec3(0,0.7,0),vec3(0.48,0.075,0.19),0.008),18.0);
  r=put(r,sdBox(b-vec3(0,0.79,0),vec3(0.52,0.02,0.22),0.008),18.0);
  r=put(r,sdBox(b-vec3(0,0.85,0),vec3(0.3,0.045,0.13),0.008),18.0);
  r=put(r,sdCyl(b-vec3(0,0.9,0),0.13,0.02)-0.01,1.0);
  if(uFx.x>0.02)r=put(r,max(abs(length(vec2(b.x,max(b.y-0.1,0.0)))-0.25)-0.016,max(abs(b.z-0.205)-0.014,-(b.y-0.08))),18.0);
  r=put(r,sdBox(p-vec3(0,0.012,-0.1),vec3(0.66,0.014,0.36),0.004),18.0);
  float k=clamp(floor(abs(p.x)/0.36+0.5),2.0,5.0);float s=p.x<0.0?-1.0:1.0;vec3 q=p-vec3(s*k*0.36,0,0.12-0.05*k);
  r=put(r,sdCyl(q-vec3(0,0.16,0),0.028,0.16),1.0);r=put(r,sdCyl(q-vec3(0,0.02,0),0.07,0.02)-0.008,1.0);
  r=put(r,length(q-vec3(0,0.4,0))-0.08,s<0.0?22.0:23.0);
  return r;
}
vec3 glowAt(vec3 p,float t){float k=clamp(floor(abs(p.x)/0.36+0.5),2.0,5.0);float s=p.x<0.0?-1.0:1.0;return near(vec3(s*k*0.36,0.4,0.12-0.05*k)-p,(vec3(0,0.3,-0.1)-p)*0.9);}
vec3 glowCol(vec3 p,float t){return abs(p.x)<0.42?vec3(1.0,0.96,0.88)*0.75:(p.x<0.0?vec3(1.0,0.34,0.05):vec3(0.06,0.75,0.12))*0.95;}
vec4 floorArt(vec2 p){float R=length(p-vec2(0,0.55));float a=atan(p.y-0.55,p.x);float w=smoothstep(0.02,0.008,abs(R-0.34))+smoothstep(0.02,0.008,abs(R-0.05))+smoothstep(0.012,0.004,abs(sin(a*12.0))*R*0.09)*step(R,0.34);return vec4(vec3(0.75,0.82,1.0),clamp(w,0.0,1.0)*0.8);}
#endif

#if SCENE==8
vec2 map(vec3 p,float t){
  vec2 r=vec2(9.0,0.0);
  vec3 b=p-vec3(0,0.78,0);b.xz=rot(b.xz,0.25*sin(t*0.6));
  float R=length(b.xy);float a=atan(b.y,b.x);
  vec3 z=b.xzy;
  r=put(r,(sdCyl(z,0.43+0.022*cos(a*24.0)*(0.3+0.7*uFx.x),0.02)-0.008)*0.8,1.0);
  vec2 q=ring(b.xy,14.0);
  r=put(r,sdEll(vec3(q.x-0.29,q.y,b.z-0.035),vec3(0.1,0.052,0.035))*0.8,2.0);
  q=ring(rot(b.xy,0.2244),14.0);
  r=put(r,sdEll(vec3(q.x-0.22,q.y,b.z-0.055),vec3(0.085,0.04,0.035))*0.8,13.0);
  if(uFx.x>0.02){q=ring(b.xy,30.0);r=put(r,(length(vec3(q.x-0.395,q.y,b.z-0.035))-0.021)*0.9,4.0);
    q=ring(b.xy,12.0);r=put(r,(length(vec3(q.x-0.135,q.y,b.z-0.08))-0.02)*0.9,1.0);}
  r=put(r,sdCyl(z-vec3(0,0.05,0),0.13,0.03)-0.01,1.0);
  r=put(r,sdEll(b-vec3(0,0,0.09),vec3(0.095,0.095,0.06)),6.0);
  float y=p.y-0.78+0.16*(1.0-cos(min(abs(p.x),2.4)*1.1));float an=atan(y,p.z);
  float th=length(vec2(y,p.z))-0.034-uFx.x*0.011*cos(p.x*46.0+an*2.0);
  r=put(r,max(th*0.6,-(abs(p.x)-0.42)),13.0);
  float k=clamp(floor(abs(p.x)/0.24+0.5),2.0,8.0)*0.24;float yy=p.y-0.78+0.16*(1.0-cos(k*1.1));
  r=put(r,length(vec3(abs(p.x)-k,yy,p.z))-0.056,mod(k/0.24+0.1,2.0)<1.0?1.0:4.0);
  r=gift(r,vec3(abs(p.x)-1.31,p.y,p.z+0.1),1.0,8.0+0.9*step(p.x,0.0)+0.02);
  r=put(r,marigold(vec3(abs(p.x)-0.62,p.y-0.08,p.z-0.5),0.45),16.0);
  return r;
}
vec3 glowAt(vec3 p,float t){return vec3(0,0.78,0.12)-p;}
vec3 glowCol(vec3 p,float t){return uAccent*0.9+0.05;}
vec4 floorArt(vec2 p){float R=length(p);float a=atan(p.y,p.x);float e=R-0.8-0.12*abs(cos(a*7.0));float l=smoothstep(0.02,0.007,abs(e))+smoothstep(0.02,0.007,abs(R-0.55));return vec4(uAccent,clamp(l,0.0,1.0)*0.85);}
#endif

#if SCENE==9
vec2 pot(vec2 r,vec3 p,float s){
  p/=s;float a=atan(p.x,p.z);
  float d=smin(sdEll(p-vec3(0,0.36,0),vec3(0.44,0.36,0.44)),sdCyl(p-vec3(0,0.74,0),0.2,0.06)-0.01,0.12);
  d+=uFx.x*0.006*smoothstep(0.8,1.0,cos(p.y*70.0))*step(p.y,0.7);
  r=put(r,d*0.85*s,11.0);
  r=put(r,(sdTorus(p-vec3(0,0.81,0),0.225,0.035)+uFx.x*0.006*cos(a*26.0))*0.8*s,1.0);
  r=put(r,(sdEll(p-vec3(0,0.84,0),vec3(0.2,0.13,0.2))+0.03*(noise(p*9.0)-0.5)*uFx.x)*0.8*s,4.0);
  if(uFx.x>0.02){vec2 q=ring(p.xz,22.0);r=put(r,(length(vec3(q.x-0.435,p.y-0.45,q.y))-0.024)*0.85*s,1.0);
    q=ring(p.xz,11.0);r=put(r,(length(vec3(q.x-0.4,p.y-0.24,q.y))-0.032)*0.85*s,2.0);}
  return r;
}
vec2 map(vec3 p,float t){
  vec2 r=vec2(9.0,0.0);
  vec3 w=mix(vec3(0.0,-0.05,1.0),mix(vec3(-1.08,-0.2,0.62),vec3(1.25,-0.35,0.55),step(0.0,p.x)),step(0.62,abs(p.x+0.02)));
  r=pot(r,p-vec3(w.x,0,w.y),w.z);
  vec3 a=vec3(0.42,0.05,0.42);vec3 b=vec3(1.45,0.5,0.12);
  float h=clamp(dot(p-a,b-a)/dot(b-a,b-a),0.0,1.0);vec3 ax=p-a-(b-a)*h;
  float f=length(ax)-0.045;
  if(uFx.x>0.02){vec3 q=p-a-(b-a)*(0.3+0.09*clamp(floor((h-0.3)/0.09+0.5),0.0,5.0));f=max(f,-(length(q-vec3(0,0.035,0.03))-0.022));}
  r=put(r,f,12.0);
  float hb=h<0.5?0.1:0.9;r=put(r,max(length(ax)-0.054,abs(h-hb)*1.16-0.035),1.0);r=put(r,max(length(ax)-0.053,abs(h-0.2)*1.16-0.018),13.0);
  vec3 e=p-vec3(0.34,1.02,-0.16);e.xy=rot(e.xy,0.45+0.04*sin(t));
  r=put(r,max(sdEll(e-vec3(0,0.12,0),vec3(0.17,0.27,0.1)),abs(e.z)-0.008)*0.7,19.0);
  r=put(r,sdCapsule(e,vec3(0,-0.4,0),vec3(0,0.1,0),0.01),7.0);
  r=diya(r,p-mix(vec3(-1.6,0,0.35),vec3(-0.45,0,0.55),step(-1.05,p.x)),0.53,t);
  return r;
}
vec3 glowAt(vec3 p,float t){return near(vec3(-0.45,0.22,0.73)-p,vec3(-1.6,0.2,0.52)-p);}
vec3 glowCol(vec3 p,float t){return vec3(1.0,0.52,0.16)*(0.85+0.1*sin(t*9.0));}
vec4 floorArt(vec2 p){float R=length(p);float a=atan(p.y,p.x);float e=abs(R-0.82-0.09*cos(a*16.0));float l=smoothstep(0.022,0.008,e)+smoothstep(0.02,0.008,abs(R-1.02));return vec4(uAccent,clamp(l,0.0,1.0)*0.8);}
#endif

#if SCENE==10
float modakS(vec3 p,float s){
  p/=s;float a=atan(p.x,p.z);float R=length(p.xz);
  float d=smin(sdEll(p-vec3(0,0.17,0),vec3(0.25,0.18,0.25)),length(vec2(R,max(abs(p.y-0.36)-0.09,0.0)))-0.03*(1.35-p.y),0.24);
  return (d+uFx.x*0.02*cos(a*13.0)*smoothstep(0.02,0.2,p.y)*smoothstep(0.52,0.25,p.y))*0.6*s;
}
vec2 map(vec3 p,float t){
  vec2 r=vec2(9.0,0.0);
  float a=atan(p.x,p.z);
  r=put(r,sdCyl(p-vec3(0,0.05,0),0.86,0.02)-0.015,1.0);
  r=put(r,(sdTorus(p-vec3(0,0.09,0),0.87,0.032)+uFx.x*0.008*cos(a*50.0))*0.8,1.0);
  r=put(r,sdCyl(p-vec3(0,0.015,0),0.5,0.02),1.0);
  float k=clamp(floor(p.x/0.48+0.5),-1.0,1.0);
  r=put(r,modakS(p-vec3(k*0.5,0.07,0.2-0.16*abs(k)),1.0),15.0);
  r=put(r,modakS(p-vec3(0,0.36,-0.16),1.12),1.0);
  r=diya(r,vec3(abs(p.x)-1.3,p.y,p.z-0.12),0.72,t);
  r=put(r,marigold(vec3(abs(p.x)-0.95,p.y-0.09,p.z-0.62),0.5),16.0);
  return r;
}
vec3 glowAt(vec3 p,float t){float s=p.x<0.0?-1.0:1.0;return vec3(s*1.3,0.27,0.36)-p;}
vec3 glowCol(vec3 p,float t){return vec3(1.0,0.52,0.15)*(0.9+0.1*sin(t*9.0));}
vec4 floorArt(vec2 p){float R=length(p);float a=atan(p.y,p.x);float e=R-1.12-0.12*abs(cos(a*9.0));return vec4(mix(uAccent,vec3(1.0,0.4,0.05),step(0.0,sin(a*18.0))),smoothstep(0.02,0.0,e)*0.75);}
#endif

#if SCENE==11
vec2 lampS(vec2 r,vec3 p,float s,float t){
  p/=s;float R=length(p.xz);
  float b=R-mix(0.33,0.055,smoothstep(0.0,0.2,p.y));b=max(b*0.6,p.y-0.24);
  b+=uFx.x*0.007*cos(p.y*110.0)*step(p.y,0.2);
  r=put(r,max(b,-p.y)*s,1.0);
  float st=max(R-0.036-uFx.x*(0.026*smoothstep(0.35,1.0,cos(p.y*30.0)))-0.012,abs(p.y-0.62)-0.6)*0.7;
  r=put(r,st*s,1.0);
  float o=length(vec2(R,(p.y-0.98)*2.0))-0.36;float i=length(vec2(R,(p.y-1.03)*2.0))-0.345;
  r=put(r,max(max(o,-i),p.y-0.93)*0.55*s,1.0);
  r=put(r,(sdCyl(p-vec3(0,0.885,0),0.27,0.006))*s,17.0);
  r=put(r,(sdTorus(p-vec3(0,0.93,0),0.35,0.014)+uFx.x*0.005*cos(atan(p.x,p.z)*36.0))*0.8*s,1.0);
  r=put(r,sdEll(p-vec3(0,1.2,0),vec3(0.07,0.1,0.07))*0.8*s,1.0);r=put(r,sdCapsule(p,vec3(0,1.25,0),vec3(0,1.38,0),0.014)*s,1.0);
  vec2 q=ring(p.xz,7.0);vec3 f=vec3(q.x-0.33,p.y-1.0,q.y);
  r=put(r,sdEll(f*vec3(1.0+max(f.y,0.0)*5.0,1.0,1.0+max(f.y,0.0)*5.0),vec3(0.034,0.085+0.008*sin(t*10.0),0.034))*0.5*s,5.0);
  return r;
}
vec2 map(vec3 p,float t){
  vec2 r=vec2(9.0,0.0);
  float side=step(0.72,abs(p.x));r=lampS(r,mix(p,vec3(abs(p.x)-1.3,p.y,p.z+0.25),side),mix(1.0,0.66,side),t+side);
  float k=ringId(p.xz-vec2(0,0.1),12.0);vec2 q=ring(p.xz-vec2(0,0.1),12.0);
  r=put(r,marigold(vec3(q.x-0.82,p.y-0.06,q.y),0.4),mod(k,2.0)<0.5?16.0:8.0+0.96);
  return r;
}
vec3 flameR(vec3 p,vec3 c,float s){vec3 q=p-c;float a=2.0*PI/7.0;float t=floor(atan(q.z,q.x)/a+0.5)*a;return c+vec3(cos(t)*0.33,1.0,sin(t)*0.33)*s-p;}
vec3 glowAt(vec3 p,float t){float s=p.x<0.0?-1.0:1.0;float side=step(0.72,abs(p.x));return flameR(p,vec3(s*1.3,0,-0.25)*side,mix(1.0,0.66,side));}
vec3 glowCol(vec3 p,float t){return vec3(1.0,0.54,0.17)*(0.55+0.06*sin(t*9.0));}
vec4 floorArt(vec2 p){
  p-=vec2(0,0.1);float R=length(p);float a=atan(p.y,p.x);
  float w=R+0.05*cos(a*12.0);float b=floor(w/0.17);
  vec3 c=b<1.0?vec3(0.95,0.75,0.05):(b<2.0?vec3(0.75,0.03,0.12):(b<3.0?vec3(0.95,0.9,0.85):(b<4.0?vec3(0.95,0.35,0.02):(b<5.0?vec3(0.45,0.05,0.4):vec3(0.95,0.62,0.02)))));
  c*=0.7+0.45*noise(vec3(p*34.0,1.0));
  return vec4(c,smoothstep(1.06,1.02,w)*0.95);
}
#endif

#if SCENE==12
vec2 map(vec3 p,float t){
  vec2 r=vec2(9.0,0.0);
  vec3 q=p;float a=atan(q.x,q.z);
  float body=smin(sdEll(q-vec3(0,0.38,0),vec3(0.46,0.38,0.46)),sdCyl(q-vec3(0,0.78,0),0.2,0.07)-0.01,0.12);
  float shell=max(body,-(body+0.035));
  float ph=(q.y-0.38)/0.17;float row=clamp(floor(ph+0.5),-1.0,1.0);
  vec2 g=ring(rot(q.xz,row*0.2618),12.0);
  float hole=length(vec2(g.y,q.y-0.38-row*0.17))-0.043;
  r=put(r,max(shell,-hole)*0.8,11.0);
  r=put(r,sdEll(q-vec3(0,0.38,0),vec3(0.39,0.32,0.39))*0.9,6.0);
  r=put(r,(sdTorus(q-vec3(0,0.86,0),0.225,0.034)+uFx.x*0.006*cos(a*26.0))*0.8,1.0);
  if(uFx.x>0.02){float rb=clamp(floor((q.y-0.38)/0.17),-1.0,0.0)*0.17+0.085;vec2 m=ring(q.xz,24.0);
    r=put(r,(length(vec3(m.x-0.448,q.y-0.38-rb,m.y))-0.02)*0.8,1.0);}
  r=diya(r,p-vec3(0,0.84,-0.08),0.5,t);
  vec3 s=vec3(abs(p.x)-1.2,p.y,p.z-0.15);
  float sg=p.x<0.0?-1.0:1.0;float sw=0.06*sin(t*1.6)*sg;
  vec3 a1=vec3(-0.42,0.06,0.0);vec3 b1=vec3(0.34+sw,1.05,-0.05);vec3 a2=vec3(0.42,0.06,0.08);vec3 b2=vec3(-0.34+sw,1.05,0.05);
  float h1=dot(s-a1,b1-a1)/dot(b1-a1,b1-a1);float h2=dot(s-a2,b2-a2)/dot(b2-a2,b2-a2);
  r=put(r,sdCapsule(s,a1,b1,0.034),fract(h1*9.0)<0.5?2.0:3.0);
  r=put(r,sdCapsule(s,a2,b2,0.034),fract(h2*9.0)<0.5?4.0:13.0);
  r=put(r,min(min(length(s-a1),length(s-b1)),min(length(s-a2),length(s-b2)))-0.052,1.0);
  r=put(r,marigold(vec3(abs(p.x)-0.62,p.y-0.08,p.z-0.52),0.45),16.0);
  return r;
}
vec3 glowAt(vec3 p,float t){vec3 c=vec3(0,0.38,0)-p;float l=length(c);return near(c*max(l-0.44,0.02)/max(l,0.001),vec3(0,1.03,0.09)-p);}
vec3 glowCol(vec3 p,float t){return mix(uAccent,vec3(1.0,0.5,0.14),0.6)*(0.62+0.06*sin(t*6.0));}
vec4 floorArt(vec2 p){float R=length(p);float a=atan(p.y,p.x);float e=R-0.98-0.13*abs(cos(a*8.0));float l=smoothstep(0.022,0.008,abs(e))+smoothstep(0.02,0.008,abs(R-0.72));vec3 c=mod(floor(a*16.0/PI),2.0)<0.5?uTag:vec3(0.0,0.6,0.55);return vec4(mix(c,vec3(1.0,0.95,0.85),clamp(l,0.0,1.0)),max(clamp(l,0.0,1.0),smoothstep(0.02,0.0,e)*step(0.72,R)*0.7));}
#endif
`;

const RENDER = `
const vec3 KEY=vec3(-0.46,0.72,0.52);
const vec3 RIM=vec3(0.66,0.42,-0.62);

vec3 env(vec3 d,float rough){
  float w=mix(0.05,0.5,rough);
  vec3 c=mix(uBottom*0.3+0.015,uTop*0.5+0.05,smoothstep(-0.4,0.8,d.y));
  c+=vec3(1.0,0.96,0.9)*1.9*smoothstep(0.8-w,0.86+w*0.5,dot(d,KEY));
  c+=vec3(0.9,0.95,1.0)*0.85*smoothstep(w+0.02,0.0,abs(d.y-0.55-0.25*d.x))*smoothstep(-0.2,0.6,d.z);
  c+=uAccent*1.1*smoothstep(0.72-w,0.95+w*0.3,dot(d,RIM));
  return c;
}
// n1 = soft noise, n2 = fine grain, both 0…1 and 0.5 when PBR is off.
// A flat list on purpose: the Windows shader compiler crashes on a long
// if / else chain here.
#define IS(lo,hi) k=step(lo,id)*step(id,hi);
#define SET(col,me,ro,gl) c=mix(c,col,k);metal=mix(metal,me,k);rough=mix(rough,ro,k);glow=mix(glow,gl,k);
vec3 material(float id,vec3 p,float n1,float n2,out float metal,out float rough,out float glow){
  metal=0.0;rough=0.42;glow=0.0;vec3 c=vec3(0.7);float k=0.0;float m=uMat.y;
  vec3 a=mix(vec3(1.0,0.6,0.19),vec3(0.72,0.44,0.15),step(0.5,m));a=mix(a,vec3(0.86,0.87,0.88),step(1.5,m));a=mix(a,vec3(0.93,0.42,0.24),step(2.5,m));
  float r=mix(0.24,0.36,step(0.5,m));r=mix(r,0.16,step(1.5,m));r=mix(r,0.28,step(2.5,m));
  a=mix(a*(0.9+0.2*n1),vec3(0.16,0.2,0.12),smoothstep(0.55,0.8,n1)*0.45*step(0.5,m)*step(m,1.5));r+=0.16*(n1-0.45);
  vec3 marble=mix(vec3(0.3,0.29,0.31),vec3(0.86,0.83,0.78),max(smoothstep(0.0,0.09,abs(n1-0.5)),1.0-uMat.x));
  float stone=step(3.5,m);float clay=step(4.5,m);
  a=mix(a,mix(marble,vec3(0.52,0.18,0.08)*(0.7+0.6*n2),clay),stone);r=mix(r,mix(0.2,0.72,clay),stone);
  IS(0.5,1.5)SET(a,1.0-stone,r,0.0)
  IS(1.5,2.5)SET(uAccent,0.0,0.42,0.0)
  IS(2.5,3.5)SET(uTag,0.0,0.42,0.0)
  IS(3.5,4.5)SET(vec3(0.8,0.75,0.66)*(0.86+0.24*n1),0.0,0.5,0.0)
  IS(4.5,5.5)SET(vec3(1.0,0.42,0.07),0.0,0.4,2.1)
  IS(5.5,6.5)SET(mix(uAccent,vec3(1.0,0.75,0.4),0.3),0.0,0.4,1.7)
  IS(6.5,7.5)SET(vec3(0.025,0.17,0.05)*(0.5+1.1*n2),0.0,0.75,0.0)
  IS(7.9,9.0)SET(hue(id-8.0),0.0,0.24,0.0)
  IS(9.5,10.5)SET(vec3(0.88,0.9,0.95),1.0,0.08,0.0)
  IS(10.5,11.5)SET(vec3(0.42,0.12,0.05)*(0.75+0.5*n1),0.0,0.62,0.0)
  IS(11.5,12.5)SET(vec3(0.36,0.17,0.06)*(0.65+0.6*n2),0.0,0.46,0.0)
  IS(12.5,13.5)SET(vec3(0.72,0.03,0.05),0.0,0.6,0.0)
  IS(13.9,14.995)SET(hue(id-14.0),0.0,0.4,1.9)
  IS(14.996,15.5)SET(vec3(0.9,0.8,0.62)*(0.9+0.15*n1),0.0,0.55,0.0)
  IS(15.5,16.5)SET(mix(vec3(1.0,0.28,0.01),vec3(1.0,0.55,0.03),n2),0.0,0.7,0.0)
  IS(16.5,17.5)SET(vec3(0.36,0.15,0.02),0.0,0.07,0.0)
  IS(17.5,18.5)SET(vec3(0.74,0.5,0.32)*(0.6+0.35*n1+0.35*n2),0.0,0.7,0.0)
  vec2 e=rot(p.xy-vec2(0.29,1.13),0.45);float w=length(e*vec2(1.5,1.0)-vec2(0,0.02));
  vec3 feather=mix(vec3(0.02,0.03,0.25),vec3(0.0,0.35,0.7),step(0.055,w));feather=mix(feather,vec3(0.75,0.42,0.05),step(0.1,w));feather=mix(feather,vec3(0.03,0.36,0.1),step(0.15,w));
  IS(18.5,19.5)SET(feather,0.35,0.35,0.0)
  float h=(id-20.0)/0.19;
  vec3 gulal=mix(vec3(0.95,0.02,0.3),vec3(1.0,0.62,0.0),step(0.5,h));gulal=mix(gulal,vec3(0.0,0.62,0.2),step(1.5,h));gulal=mix(gulal,vec3(0.05,0.3,0.95),step(2.5,h));gulal=mix(gulal,vec3(0.6,0.05,0.85),step(3.5,h));
  IS(19.9,20.9)SET(gulal*(0.75+0.5*n2),0.0,0.95,0.0)
  IS(20.95,21.5)SET(vec3(0.62,0.33,0.1)*(0.7+0.6*n2),0.0,0.65,0.0)
  IS(21.5,22.5)SET(vec3(1.0,0.2,0.01),0.0,0.4,1.5)
  IS(22.5,23.5)SET(vec3(0.07,0.7,0.12),0.0,0.4,2.2)
#if SCENE>12
  IS(23.9,24.5)SET(vec3(0.84,0.86,0.9)*(0.93+0.1*n1),0.0,0.55,0.0)
  IS(24.6,25.5)SET(vec3(0.02,0.024,0.05),0.0,0.32,0.0)
  IS(25.6,26.5)SET(vec3(1.0,0.27,0.015),0.0,0.65,0.0)
  IS(26.6,27.5)SET(vec3(0.01,0.3,0.03),0.0,0.65,0.0)
  IS(27.6,28.5)SET(vec3(0.1,0.36,0.04)*(0.6+0.8*n2),0.0,0.5,0.0)
  IS(28.6,29.5)SET(vec3(0.52,0.12,0.06)*(0.65+0.4*n1+0.3*n2),0.0,0.75,0.0)
  IS(29.6,30.5)SET(vec3(1.0,0.6,0.2),0.0,0.4,1.7)
  IS(30.6,31.5)SET(vec3(1.0,0.93,0.78)*(0.8+0.4*n1),0.0,0.4,1.0)
  IS(32.6,33.5)SET(vec3(1.0,0.62,0.03)*(0.85+0.25*n1),0.0,0.45,0.0)
  IS(33.6,34.5)SET(vec3(0.0,0.0,0.22),0.0,0.6,0.0)
  IS(34.6,35.5)SET(vec3(0.95,0.42,0.04)*(0.7+0.5*n2),0.0,0.55,0.0)
  IS(35.6,36.5)SET(vec3(0.075,0.03,0.015)*(0.7+0.6*n2),0.0,0.22,0.0)
  IS(36.6,37.5)SET(vec3(1.0,0.36,0.06),0.0,0.4,1.9)
  IS(37.6,38.5)SET(vec3(0.5,0.6,0.72)*(0.5+0.6*n1),0.0,0.7,0.0)
  IS(38.6,39.5)SET(mix(vec3(1.0,0.62,0.12),vec3(1.0,0.12,0.01),clamp(p.y*1.35-0.1+1.3*(n1-0.5),0.0,1.0)),0.0,0.4,1.55)
  IS(39.6,40.5)SET(vec3(0.95,0.3,0.45)*(0.85+0.3*n1),0.0,0.5,0.0)
#endif
  rough=clamp(rough*mix(1.75,0.4,uMat.z),0.05,1.0);
  return c;
}
vec3 ggx(vec3 n,vec3 v,vec3 l,vec3 f0,vec3 alb,float metal,float rough){
  vec3 h=normalize(v+l);float nl=max(dot(n,l),0.0);float nv=max(dot(n,v),0.05);float nh=max(dot(n,h),0.0);
  float a=rough*rough;float a2=a*a;float q=nh*nh*(a2-1.0)+1.0;float D=a2/(PI*q*q+0.0001);
  float k=(rough+1.0)*(rough+1.0)/8.0;float G=1.0/((nl*(1.0-k)+k)*(nv*(1.0-k)+k)*4.0);
  vec3 F=f0+(1.0-f0)*pow(1.0-max(dot(h,v),0.0),5.0);
  return (alb*(1.0-metal)*(1.0-F)/PI+D*G*F)*nl;
}
vec3 backdrop(vec2 uv){
  vec2 q=uv*vec2(0.55,1.0)-vec2(0,0.1);
  return mix(uBottom,uTop,clamp(uv.y*0.5+0.5,0.0,1.0))+uAccent*0.1*exp(-dot(q,q)*2.4);
}
vec3 aces(vec3 x){return clamp((x*(2.51*x+0.03))/(x*(2.43*x+0.59)+0.14),0.0,1.0);}

// The celebration: particles in the air, on flat layers from near to far, so
// the scene's objects can stand in front of them. The second pass in render()
// looks from under the floor, which gives their reflection.
#if PARTY
vec3 dye(float h,vec3 a,vec3 b,vec3 c){return h<0.34?a:(h<0.67?b:c);}
vec4 party(vec3 ro,vec3 rd,float dist,float t){
  vec4 acc=vec4(0);float kind=KIND;float amt=uParty.y;
  if(kind<1.5){
    float s=(-1.6-ro.z)/rd.z;vec2 p=(ro+rd*s).xy;
    if(s<dist){
      for(int i=ZERO;i<6;i++){
        float f=float(i);float T=t*0.36+f*0.417+2.0;float u=fract(T);float seed=floor(T)*7.31+f*31.7;
        if(hash1(seed+9.0)<0.3+0.7*amt){
          vec2 c=vec2((mod(f,3.0)-1.0)*1.35+(hash1(seed)-0.5)*1.1,0.98+0.5*hash1(seed+1.0));
          vec3 tone=mix(hue(hash1(seed+3.0)),vec3(1.0,0.75,0.3),0.25);float rise=clamp(u/0.2,0.0,1.0);
          if(rise<1.0){
            vec2 q=p-vec2(c.x+0.02*sin(p.y*20.0),mix(-0.1,c.y,1.0-(1.0-rise)*(1.0-rise)));
            acc.rgb+=vec3(1.0,0.7,0.35)*exp(-q.x*q.x*9000.0)*smoothstep(-0.32*(1.0-rise)-0.03,0.0,q.y)*step(q.y,0.008)*1.4;
          }else{
            float b=(u-0.2)/0.8;float R=(0.34+0.26*hash1(seed+2.0))*(1.0-exp(-5.0*b));float fade=(1.0-b)*(1.0-b);
            vec2 q=p-c+vec2(0,0.26*b*b);float l=length(q);
            if(l<0.7){
              for(int j=ZERO;j<3;j++){
                float g=float(j);float n=12.0+g*9.0;vec2 e=rot(q,seed+g*0.4);float k=ringId(e,n);vec2 v=ring(e,n);
                float len=R*(0.42+0.27*g+0.1*hash1(k*1.7+g+seed));
                float line=exp(-v.y*v.y*(26000.0-9000.0*b))*smoothstep(len*mix(0.2,0.75,b),len,v.x)*step(v.x,len+0.004);
                float head=exp(-((v.x-len)*(v.x-len)+v.y*v.y)*9000.0)*(0.6+0.4*sin(t*34.0+k*5.0));
                acc.rgb+=mix(tone,vec3(1.0,0.9,0.7),0.3*(1.0-g*0.5))*(line*0.9+head*2.2)*fade*1.5;
              }
              acc.rgb+=tone*(exp(-l*l*90.0)*exp(-b*13.0)*3.0+exp(-l*l*7.0)*fade*0.12);
            }
          }
        }
      }
    }
    return acc;
  }
  float lamp=step(5.5,kind)*step(kind,6.5);float gulal=step(7.5,kind);float still=step(6.5,kind)*step(kind,7.5);float snow=step(3.5,kind)*step(kind,4.5);float petal=step(4.5,kind)*step(kind,5.5);
  float cell=0.36+0.1*petal+0.62*lamp+0.95*gulal-0.04*snow;float fall=0.34-0.16*snow-0.12*petal-0.43*lamp-0.36*still-0.34*gulal;
  float many=mix(0.16,0.8,amt)*(1.0-0.25*lamp-0.35*still);
  for(int i=ZERO;i<8;i++){
    float f=float(i);float z=mix(1.7-1.5*gulal-2.1*lamp,-2.1,f/7.0);float s=(z-ro.z)/rd.z;
    if(s>dist||acc.a>0.97)break;
    vec2 p=(ro+rd*s).xy;vec2 g=p/cell+vec2(f*3.71+0.25*sin(t*0.35+f*1.9),t*fall/cell+f*5.33);
    vec2 id=floor(g);vec2 q=fract(g)-0.5;
    float h=hash1(dot(id,vec2(1.271,3.117))+f*0.731);float a=hash1(h*91.7+1.3);float b=hash1(h*47.1+5.9);float c=hash1(h*13.3+8.1);
    if(h<many*(z>0.6?0.35:1.0)){
      float w=0.004+0.011*abs(z-0.1)*0.6;
      q=(q-(vec2(a,b)-0.5)*0.5*(1.0-0.7*lamp)-vec2(0.09*sin(t*(0.7+a)+c*6.28),0.0))*cell;
      vec3 col=vec3(1);float al=0.0;vec2 rim=abs(fract(g)-0.5);
      if(kind<3.5){
        float turn=cos(t*(2.0+3.0*b)+c*20.0);vec2 e=rot(q,c*6.28+t*(a-0.5)*2.0);e.y/=max(abs(turn),0.14);
        col=kind<2.5?mix(hue(b),uAccent,step(0.66,c)):dye(b,vec3(1.0,0.27,0.015),vec3(0.95),vec3(0.01,0.36,0.04));
        al=smoothstep(w,-w*0.4,max(abs(e.x)-0.024,abs(e.y)-0.014));col*=0.5+0.75*abs(turn);
      }else if(kind<4.5){al=smoothstep(0.016+0.012*c+w,0.004,length(q))*0.92;}
      else if(kind<5.5){
        float turn=0.45+0.55*abs(cos(t*(0.9+a)+c*20.0));vec2 e=rot(q,c*6.28+sin(t*0.8+b*6.0));e.y/=turn;float r=0.046+0.014*a;
        float d=length(vec2(e.x,abs(e.y)+r*0.55))-r*1.14;al=smoothstep(w*0.7,-w*0.4,d);
        col=dye(b,vec3(1.0,0.3,0.01),vec3(0.85,0.03,0.12),vec3(1.0,0.62,0.05))*(0.55+0.55*turn+3.0*e.x);
      }else if(kind<6.5){
        q.x+=0.02*sin(t*0.7+c*6.28);float y=clamp(q.y/0.19+0.5,0.0,1.0);
        float d=max(abs(q.x)-mix(0.052,0.078,y)*(1.0-0.5*smoothstep(0.8,1.0,y)),abs(q.y)-0.095);al=smoothstep(w,-w,d);
        col=mix(vec3(1.0,0.72,0.28)*1.9,vec3(1.0,0.24,0.04)*0.75,smoothstep(0.0,0.85,y))*(0.9+0.1*sin(t*7.0+c*20.0));
        acc.rgb+=(1.0-acc.a)*vec3(1.0,0.4,0.1)*0.16*exp(-dot(q,q)*46.0);
      }else if(kind<7.5){
        float tw=pow(0.5+0.5*sin(t*(1.6+2.0*a)+c*40.0),3.0);vec2 e=abs(q);float d2=dot(q,q);
        float cross4=exp(-e.x*420.0)*exp(-e.y*26.0)+exp(-e.y*420.0)*exp(-e.x*26.0);
        acc.rgb+=(1.0-acc.a)*mix(uAccent,vec3(1.0,0.88,0.6),0.45)*tw*(cross4*1.3+0.00022/(d2+0.00012)*exp(-d2*260.0));
      }else{
        float u=fract(t*0.09+c);float d=length(q)*2.0/cell+0.5*(fbm(vec3(rot(q,0.6+c*3.0)*3.6,t*0.16+c*9.0))-0.5);
        al=smoothstep(0.66,0.0,d/(0.4+0.6*smoothstep(0.0,0.35,u)))*sin(u*PI)*0.7*smoothstep(0.5,0.3,max(rim.x,rim.y));col=hue(a)*1.05;
      }
      acc.rgb+=(1.0-acc.a)*al*col;acc.a+=(1.0-acc.a)*al;
    }
  }
  return acc;
}
#endif

// Everything runs in one loop with one call to map(): march, then four probes
// for the surface normal, one for occlusion, up to twelve for the shadow, then
// light the point and start over for the floor reflection. Windows compiles
// every call to map() in full, so a second one doubles the start-up time.
// ZERO (a 0 the compiler cannot see) stops it unrolling the loop.
vec4 render(vec2 frag){
  vec2 uv=(frag*2.0-uRes)/uRes.y;float t=uTime;
  vec3 ro=vec3(0.32*sin(t*0.28),0.86+0.04*sin(t*0.21),4.2);vec3 ta=vec3(0,0.69,0);
  vec3 f=normalize(ta-ro);vec3 sd=normalize(cross(f,vec3(0,1,0)));vec3 up=cross(sd,f);
  vec3 cam=normalize(uv.x*sd+uv.y*up+4.0*f);
  vec3 bg=backdrop(uv);vec3 col=vec3(0);vec3 bloom=vec3(0);float dist=7.5;
  vec3 o=ro;vec3 rd=cam;float weight=1.0;float first=1.0;
  float phase=0.0;float d=0.02;float steps=0.0;float id=0.0;float tf=rd.y<-0.001?-o.y/rd.y:40.0;float tmax=min(tf,7.5);
  vec3 p=ro;vec3 n=vec3(0);vec3 e=vec3(0);float ao=1.0;float sh=1.0;float count=0.0;float mir=0.0;float mdist=0.0;
  for(int i=ZERO;i<150;i++){
    vec3 q=o+rd*d;
    if(phase>0.5){
      e=vec3(count<0.5||count>2.5?1.0:-1.0,count>1.5?1.0:-1.0,abs(count-1.0)<0.5||count>2.5?1.0:-1.0);
      q=phase<1.5?p+e*0.0012:(phase<2.5?p+n*0.08:p+n*0.012+KEY*d);
    }
    vec2 h=map(q,t);
    if(phase<0.5){
      steps+=1.0;
      if(h.x<0.0012*d){id=floor(h.y*200.0+0.25+uGrade.x*0.25)/200.0;p=q;phase=1.0;n=vec3(0);count=0.0;dist=first>0.5?d:dist;mdist=first>0.5?0.0:tf+d;}
      else{
        vec3 g=glowAt(q,t);float gd=dot(g,g);float s=min(h.x*0.86,0.3);
        bloom+=weight*mix(0.8,1.0,first)*glowCol(q,t)*min(s,0.12)*(0.05/(0.012+gd)+0.02/(0.12+gd));
        d+=s;
        if(d>tmax||steps>(first>0.5?84.0:42.0)*uMat.w){
          dist=first>0.5?tmax:dist;
          if(first>0.5&&tf<7.5){id=0.0;p=o+rd*tf;n=vec3(0,1,0);phase=2.0;}
          else{col+=weight*bg*mix(0.8,1.0,first);mdist=first>0.5?0.0:12.0;break;}
        }
      }
    }
    else if(phase<1.5){n+=e*h.x;count+=1.0;if(count>3.5){n=normalize(n);phase=2.0;}}
    else if(phase<2.5){ao=clamp(0.33+h.x*7.0,0.0,1.0);sh=1.0;phase=first>0.5?3.0:4.0;tmax=d;d=0.05;count=0.0;}
    else{sh=min(sh,9.0*h.x/d);d+=clamp(h.x,0.04,0.22);count+=1.0;if(sh<0.02||count>11.5)phase=4.0;}

    if(phase>3.5){
      sh=clamp(sh,0.0,1.0);
      vec3 g=glowAt(p,t);float gd=dot(g,g);vec3 gl=glowCol(p,t);vec3 gn=g/sqrt(gd+0.0001);
      float fl=step(id,0.4);float n1=0.5;float n2=0.5;
      if(uMat.x>0.5){n1=fbm(p*mix(vec3(8.0),vec3(1.9,1.0,3.0),fl));n2=noise(p*mix(30.0,24.0,fl));}
      vec3 lit;float next=0.0;
      if(fl>0.5){
        vec3 alb=mix(uTop,uBottom,0.5)*0.45+0.012;
        alb=mix(alb,mix(alb*1.9+0.03,alb,smoothstep(0.0,0.07,abs(n1-0.5))),uMat.x);
        vec4 art=floorArt(p.xz);art.a*=step(0.02,uFx.x);alb=mix(alb,art.rgb*0.62,art.a);
        lit=alb*((0.5+0.95*sh)*ao+gl*0.75*max(g.y,0.05)/sqrt(gd+0.001)/(0.1+gd));
        float fade=smoothstep(4.6,7.2,tf);lit=mix(lit,bg,fade);
        next=clamp((0.34+0.66*pow(1.0-max(-rd.y,0.0),4.0))*uFx.y*0.8,0.0,0.92)*mix(1.0,0.55,art.a)*(1.0-fade);
        float w=((1.0-uMat.z)*0.05+0.008)*uMat.x;
        n=normalize(vec3((n2-0.5)*w,1.0,(n1-0.5)*w));
#ifdef WATER
        n=normalize(vec3(0.012*sin(p.x*11.0+t*1.3+4.0*n1),1.0,0.035*sin(p.z*26.0-t*1.6+3.0*sin(p.x*2.3+t*0.4))+0.02*sin(p.z*47.0+p.x*5.0+t*2.1)));
#endif
      }else{
        float metal;float rough;float glow;vec3 alb=material(id,p,n1,n2,metal,rough,glow);
        vec3 flat3=alb*(0.42+0.5*max(dot(n,KEY),0.0)+gl*max(dot(n,gn),0.0)*0.12/(0.12+gd))*mix(0.75,1.0,ao);
        float face=step(9.5,id)*step(id,10.5);
        vec3 m=p-vec3(0,0.78,0);m.xz=rot(m.xz,t*0.3);
        float a=(floor(atan(m.x,m.z)*14.0/PI)+0.5)*PI/14.0;float b=(floor(asin(clamp(m.y/length(m),-1.0,1.0))*14.0/PI)+0.5)*PI/14.0;
        vec3 tile=vec3(sin(a)*cos(b),sin(b),cos(a)*cos(b));tile.xz=rot(tile.xz,-t*0.3);
        alb=mix(alb,hue(hash1(floor(a*20.0)+floor(b*20.0)*17.0)+t*0.05),0.25*face);
        n=mix(normalize(n+mix(0.08,0.045,metal)*vec3(n2-0.5,n1-0.5,0.5-n2)),tile,face);
        vec3 v=-rd;vec3 f0=mix(vec3(0.045),alb,metal);
        lit=ggx(n,v,KEY,f0,alb,metal,rough)*vec3(1.0,0.95,0.86)*3.4*sh;
        lit+=ggx(n,v,RIM,f0,alb,metal,rough)*(uAccent*1.6+0.6)*1.3;
        lit+=ggx(n,v,gn,f0,alb,metal,max(rough,0.25))*gl*1.5/(0.09+gd);
        vec3 F=f0+(max(vec3(1.0-rough),f0)-f0)*pow(1.0-max(dot(n,v),0.0),5.0);
        lit+=env(reflect(rd,n),rough)*F*ao+alb*(1.0-metal)*(uTop*0.35+0.13+uAccent*0.05)*ao;
        lit+=alb*0.16*step(19.9,id)*step(id,20.9);
        lit=mix(flat3,lit,uMat.x);
        float core=max(dot(n,-rd),0.0);lit=mix(lit,alb*glow*(0.45+0.7*core)+vec3(0.5,0.42,0.25)*pow(core,4.0)*glow*0.45,step(0.01,glow));
        lit=mix(lit,mix(bg*0.8,lit,exp(-tmax*0.55)),1.0-first);
      }
      col+=weight*(1.0-next)*lit;weight*=next;mir=max(mir,next);
      if(weight<0.01)break;
      rd=normalize(reflect(rd,n));o=p+vec3(0,0.004,0);d=0.02;tmax=3.4;steps=0.0;first=0.0;phase=0.0;
    }
  }
  if(uFx.w>0.01){
    vec3 fog=vec3(0);float tr=1.0;float ds=max(dist-2.9,0.0)/14.0;float j=hash3(vec3(frag,fract(t)*61.0));
    for(int i=ZERO;i<14;i++){
      vec3 p=ro+cam*(2.9+ds*(float(i)+j));
      float n=fbm(p*vec3(1.5,2.2,1.5)+vec3(t*0.13,-t*0.03,t*0.07));
      float b=clamp(floor(p.x/1.35+0.5),-1.0,1.0);float h=1.7-p.y;
      float beam=smoothstep(0.32,0.0,abs(p.x-b*1.25-(0.22*sin(t*0.35+b*2.1)+b*0.16)*h)/(0.45+0.45*h));
      float dens=uFx.w*(exp(-max(p.y,0.0)*3.4)*smoothstep(0.3,0.75,n)*1.5+0.1*beam*(0.4+n));
      vec3 g=glowAt(p,t);
      vec3 li=mix(uTop,uAccent,0.3)*0.34+0.035+uAccent*0.3*beam+glowCol(p,t)*0.085/(0.1+dot(g,g));
      float a=1.0-exp(-dens*ds*1.5);fog+=tr*a*li;tr*=1.0-a;
    }
    col=col*tr+fog;
  }
  col+=bloom*uFx.z*0.5;
#if PARTY
  if(uParty.x>0.5){
    for(int i=ZERO;i<2;i++){
      float w=i>0?1.0:mir;vec3 flip=vec3(1.0,i>0?1.0:-1.0,1.0);
      if(w>0.02){vec4 c=party(ro*flip,cam*flip,i>0?dist:mdist,t);col=col*(1.0-c.a*w)+c.rgb*w;}
    }
  }
#endif
  if(uGrade.x>0.5){
    col*=uGrade.y;
    float l=dot(col,vec3(0.2126,0.7152,0.0722));
    col=mix(vec3(l),col,uGrade.w);
    col=pow(max(col,0.0)/0.18,vec3(uGrade.z))*0.18;
    col*=mix(uShadowTint,uHighTint,smoothstep(0.05,0.75,l));
    col=aces(col*0.92);
  }else col=clamp(col*0.82,0.0,1.0);
  col=pow(col,vec3(1.0/2.2))+(hash3(vec3(frag,1.0))-0.5)/255.0;
  float a=smoothstep(0.0,0.16,frag.y/uRes.y)*smoothstep(1.0,0.84,frag.y/uRes.y);
  return vec4(col*a,a);
}
`;

/** `celebration`: its place in CELEBRATIONS, 0 for none. */
export function fragmentShader(scene: SceneName, celebration = 0) {
  return `#version 300 es\n#define SCENE ${SCENE_IDS[scene]}\n#define PARTY ${celebration > 0 ? 1 : 0}\n#define KIND ${celebration.toFixed(1)}\n${UNIFORMS}#define ZERO min(0,int(uTime))\n${HELPERS}${PROPS}${MORE_PROPS}${SCENES}${FESTIVAL_SCENES}${RENDER}\nout vec4 pixel;\nvoid main(){pixel=render(gl_FragCoord.xy);}`;
}
