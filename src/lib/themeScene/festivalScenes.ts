// More festival scenes for the shader in shader.ts: same rules, one #if block
// each with map(), glowAt(), glowCol() and floorArt(). No gods, faces or holy
// text; objects people know the festival by.

export const MORE_PROPS = `
vec2 flame(vec2 r,vec3 f,float s,float t){
  f/=s;f.x-=sin(t*7.0+s*9.0)*0.02*smoothstep(-0.05,0.15,f.y);float w=1.0+max(f.y,0.0)*5.0;
  return put(r,sdEll(f*vec3(w,1.0,w),vec3(0.05,0.13+0.012*sin(t*11.0+s*20.0),0.05))*0.5*s,5.0);
}
vec2 cane(vec2 r,vec3 p,vec3 a,vec3 b,float s){
  float h=clamp(dot(p-a,b-a)/dot(b-a,b-a),0.0,1.0);float j=smoothstep(0.8,1.0,cos(h*44.0));
  r=put(r,length(p-a-(b-a)*h)-s-uFx.x*0.2*s*j,j>0.6?15.0:28.0);
  vec3 q=p-b;vec2 l=ring(q.xz,5.0);
  return put(r,sdEll(vec3(l.x-0.17,q.y-0.07+l.x*l.x*1.1,l.y),vec3(0.19,0.014,0.03))*0.5,28.0);
}
vec2 fir(vec2 r,vec3 p,float s){
  p/=s;float y=clamp((p.y-0.14)/1.0,0.0,0.999);float l=fract(y*4.0);float a=atan(p.x,p.z);
  float R=mix(0.42,0.08,y)*(1.0-0.45*l)+uFx.x*0.025*cos(a*13.0+floor(y*4.0)*1.7);
  r=put(r,max((length(p.xz)-R)*0.5,abs(p.y-0.64)-0.5)*s,l>0.5+0.1*cos(a*7.0)?24.0:7.0);
  return put(r,sdCyl(p-vec3(0,0.07,0),0.06,0.08)*s,12.0);
}
vec2 drum(vec2 r,vec3 p,float len,float rad,float body){
  float R=length(p.yz);float a=atan(p.y,p.z);float x=p.x/len;
  float b=rad*(1.0+0.16*(1.0-x*x));
  r=put(r,max(R-b,abs(p.x)-len)*0.8,body);
  float e=abs(abs(p.x)-len);
  r=put(r,length(vec2(R-rad,e))-0.028,1.0);
  r=put(r,max(R-rad+0.01,abs(p.x)-len-0.012),R<rad*0.42?25.0:24.0);
  if(uFx.x>0.02){float z=abs(mod(a*7.0/PI+0.5*step(0.0,x)*0.0,1.0)-0.5)*4.0-1.0;
    r=put(r,(length(vec2(R-b,(x*0.96-z)*len*0.22))-0.011)*0.6+max(abs(x)-0.97,0.0),15.0);}
  return r;
}
`;

export const FESTIVAL_SCENES = `
#if SCENE==13
// a: centre height, radius, turn, half opening of the arc
float arcS(vec2 p,vec4 a){p.y-=a.x;p=rot(p,a.z);p.x=abs(p.x);vec2 c=vec2(sin(a.w),cos(a.w));return c.y*p.x>c.x*p.y?length(p-c*a.y):abs(length(p)-a.y);}
float lineS(vec2 p,vec4 l){vec2 a=p-l.xy;vec2 b=l.zw-l.xy;return length(a-b*clamp(dot(a,b)/max(dot(b,b),0.0001),0.0,1.0));}
float digit(vec2 p,float n){
  vec4 no=vec4(9.0);vec4 A=vec4(0.0,9.0,0.0,3.14);vec4 B=A;vec4 l=no;vec4 m=no;vec4 k=no;
  if(n<0.5){A=vec4(0.14,0.14,0.0,1.571);B=vec4(-0.14,0.14,3.1416,1.571);l=vec4(-0.14,-0.14,-0.14,0.14);m=vec4(0.14,-0.14,0.14,0.14);}
  if(abs(n-1.0)<0.5){l=vec4(0.02,-0.28,0.02,0.28);m=vec4(0.02,0.28,-0.1,0.17);k=vec4(-0.1,-0.28,0.14,-0.28);}
  if(abs(n-2.0)<0.5){A=vec4(0.14,0.14,0.305,1.876);l=vec4(0.115,0.06,-0.14,-0.28);m=vec4(-0.14,-0.28,0.15,-0.28);}
  if(abs(n-3.0)<0.5){A=vec4(0.14,0.14,1.047,2.094);B=vec4(-0.14,0.14,2.094,2.094);}
  if(abs(n-4.0)<0.5){l=vec4(0.07,-0.28,0.07,0.28);m=vec4(0.07,0.28,-0.15,-0.1);k=vec4(-0.15,-0.1,0.16,-0.1);}
  if(abs(n-5.0)<0.5){B=vec4(-0.13,0.15,1.658,2.45);l=vec4(-0.1,0.28,0.13,0.28);m=vec4(-0.1,0.28,-0.12,-0.02);}
  if(abs(n-6.0)<0.5){B=vec4(-0.13,0.15,0.0,3.14);l=vec4(-0.14,-0.08,0.05,0.28);}
  if(abs(n-7.0)<0.5){l=vec4(-0.14,0.28,0.15,0.28);m=vec4(0.15,0.28,-0.04,-0.28);}
  if(abs(n-8.0)<0.5){A=vec4(0.15,0.13,0.0,3.14);B=vec4(-0.13,0.15,0.0,3.14);}
  if(n>8.5){A=vec4(0.13,0.15,0.0,3.14);l=vec4(0.14,0.08,-0.05,-0.28);}
  return min(min(arcS(p,A),arcS(p,B)),min(lineS(p,l),min(lineS(p,m),lineS(p,k))));
}
float spot(float x){return x<-0.79?-1.13:(x<0.17?-0.31:(x<0.815?0.5:1.13));}
vec3 balloon(vec3 p,float t){
  vec3 q=vec3(abs(p.x),p.y,p.z);float s=p.x<0.0?0.0:2.0;
  vec3 a=vec3(1.62,1.0+0.03*sin(t+s),-0.3)-q;vec3 b=vec3(1.3,1.24+0.03*sin(t*0.8+1.0+s),-0.5)-q;vec3 c=vec3(1.78,1.36+0.03*sin(t*1.1+2.0+s),-0.6)-q;
  return near(near(a,b),c);
}
vec2 map(vec3 p,float t){
  vec2 r=vec2(9.0,0.0);float year=floor(uParty.z+0.5);float c=spot(p.x);
  if(abs(c+0.31)>0.05){
    float n=c<-1.0?floor(year/1000.0):(c<1.0?mod(floor(year/10.0),10.0):mod(year,10.0));
    float s=digit((p.xy-vec2(c,0.5))/1.3,n)*1.3;
    float b=max(s-0.1,abs(p.z)-0.1);b=max(b,-max(s-0.072,0.055-p.z));
    r=put(r,b*0.85,1.0);
    r=put(r,(length(vec2(max(s-0.02,0.0),p.z-0.085))-0.03)*0.85,30.0);
  }else{
    vec3 k=p-vec3(-0.31,0.52,0.0);float R=length(k.xy);
    r=put(r,max(R-0.4,abs(k.z)-0.07)-0.012,1.0);
    r=put(r,length(vec2(R-0.4,k.z-0.07))-0.036-uFx.x*0.006*cos(atan(k.y,k.x)*40.0),1.0);
    r=put(r,max(R-0.375,abs(k.z-0.082)-0.01),31.0);
    vec2 q=ring(k.xy,12.0);r=put(r,max(max(abs(q.x-0.32)-0.032,abs(q.y)-0.01),abs(k.z-0.1)-0.012),25.0);
    float m=-(1.0-min(mod(t,16.0)/11.0,1.0))*PI/6.0;
    vec2 h=rot(k.xy,m);r=put(r,max(max(abs(h.y-0.12)-0.17,abs(h.x)-0.013+0.02*max(h.y-0.2,0.0)),abs(k.z-0.115)-0.008),25.0);
    h=rot(k.xy,m/12.0);r=put(r,max(max(abs(h.y-0.07)-0.12,abs(h.x)-0.019),abs(k.z-0.115)-0.008),25.0);
    h=rot(k.xy,floor(t)*PI/30.0);r=put(r,max(max(abs(h.y-0.1)-0.19,abs(h.x)-0.006),abs(k.z-0.13)-0.006),13.0);
    r=put(r,length(k-vec3(0,0,0.125))-0.026,1.0);
    vec3 e=vec3(abs(k.x)-0.25,k.y-0.4,k.z);e.xy=rot(e.xy,0.55);
    r=put(r,max(length(e)-0.12,-e.y)*0.9,1.0);r=put(r,length(e-vec3(0,0.13,0))-0.022,1.0);
    r=put(r,sdCapsule(vec3(abs(k.x),k.y,k.z),vec3(0.25,-0.36,0),vec3(0.33,-0.5,0),0.026),1.0);
  }
  float g=min(min(abs(p.x+0.79),abs(p.x-0.17)),abs(p.x-0.815));r=put(r,g+0.05,1.0);
  vec3 b=balloon(p,t);float id=floor((abs(p.x)+b.x)*10.0)+step(0.0,p.x)*3.0;
  r=put(r,(sdEll(b,vec3(0.145,0.175,0.145)))*0.9,8.0+hash1(id)*0.99);
  r=put(r,length(vec2(b.x-0.015*sin(p.y*9.0+t),b.z))-0.005+max(-b.y+0.17,0.0),24.0);
  return r;
}
vec3 glowAt(vec3 p,float t){float c=spot(p.x);if(abs(c+0.31)<0.05){vec2 k=p.xy-vec2(-0.31,0.52);k*=min(1.0,0.36/max(length(k),0.001));return vec3(vec2(-0.31,0.52)+k,0.12)-p;}
  return vec3(c+clamp(p.x-c,-0.17,0.17),clamp(p.y,0.16,0.84),0.1)-p;}
vec3 glowCol(vec3 p,float t){return vec3(1.0,0.66,0.26)*(p.x>-0.79&&p.x<0.17?0.16:0.2);}
vec4 floorArt(vec2 p){
  vec2 g=p*7.0;vec2 i=floor(g);vec2 q=rot(fract(g)-0.5,hash1(dot(i,vec2(3.7,9.1)))*6.0);
  float h=hash1(dot(i,vec2(5.3,2.9)));return vec4(h<0.5?uAccent*1.4:hue(h*3.0)*1.3,step(max(abs(q.x)-0.2,abs(q.y)-0.09),0.0)*step(h,0.62));
}
#endif

#if SCENE==14
#define WATER
vec3 cabin(vec3 p,float t){vec3 c=vec3(1.08,0.62,0.3);vec2 q=p.xy-c.xy;float a=2.0*PI/12.0;float k=floor((atan(q.y,q.x)-t*0.2)/a+0.5)*a+t*0.2;return vec3(c.xy+vec2(cos(k),sin(k))*0.45,c.z)-p;}
vec2 block(vec2 r,vec3 p,float z,float low,float high,float seed){
  float k=floor(p.x/0.34+0.5);float h=low+(high-low)*hash1(k*3.7+seed);float w=0.1+0.05*hash1(k*7.1+seed);
  vec3 q=vec3(p.x-k*0.34,p.y-h*0.5,p.z-z);
  float d=sdBox(q,vec3(w,h*0.5,0.12),0.005);d=min(d,sdBox(q-vec3(0,h*0.5,0),vec3(w*0.5,0.04,0.06),0.0));
  vec2 g=vec2(q.x/0.042,p.y/0.055);vec2 f=abs(fract(g)-0.5);
  float lit=step(max(f.x-0.3,f.y-0.26),0.0)*step(0.42,hash1(dot(floor(g),vec2(4.1,9.7))+k*2.3+seed))*step(0.06,h-p.y)*step(0.1,uFx.x);
  return put(r,d*0.7,lit>0.5?30.0:25.0);
}
vec2 map(vec3 p,float t){
  vec2 r=vec2(9.0,0.0);
  r=block(r,p,-0.05,0.16,0.44,1.0);
  r=block(r,p+vec3(0.17,0,0),-0.6,0.45,0.95,6.0);
  vec3 q=p-vec3(-0.35,0.0,-0.3);float y=clamp(q.y/1.3,0.0,1.0);float R=mix(0.2,0.03,floor(y*7.0)/7.0);
  float a=atan(q.x,q.z);float lit=step(0.2,fract(q.y*17.0))*step(-0.3,cos(a*14.0));
  r=put(r,max(length(q.xz)-R*(1.0+0.12*cos(a*3.0)),abs(q.y-0.6)-0.6)*0.6,lit*uFx.x>0.05?30.0:1.0);
  r=put(r,sdCapsule(q,vec3(0,1.2,0),vec3(0,1.42,0),0.01),1.0);r=put(r,length(q-vec3(0,1.43,0))-0.025,14.0);
  vec3 c=p-vec3(1.08,0.62,0.3);float L=length(c.xy);
  r=put(r,length(vec2(L-0.42,abs(c.z)-0.04))-0.013,1.0);
  vec2 s=ring(rot(c.xy,-t*0.2),12.0);r=put(r,max(length(vec2(s.y,abs(c.z)-0.04))-0.007,L-0.42),24.0);
  r=put(r,length(cabin(p,t))-0.05,14.0+fract(floor((atan(c.y,c.x)-t*0.2)/(2.0*PI)*12.0+0.5)/6.0)*0.98);
  r=put(r,sdCyl(c.xzy,0.05,0.07)-0.01,1.0);
  r=put(r,sdCapsule(vec3(abs(c.x),c.y,abs(c.z)),vec3(0,0,0.08),vec3(0.24,-0.62,0.1),0.016),1.0);
  return r;
}
vec3 glowAt(vec3 p,float t){return near(cabin(p,t),(vec3(clamp(p.x,-2.6,2.6),clamp(p.y,0.05,0.25),0.1)-p)*1.4);}
vec3 glowCol(vec3 p,float t){vec3 c=cabin(p,t);vec2 q=p.xy-vec2(1.08,0.62);float k=fract(floor((atan(q.y,q.x)-t*0.2)/(2.0*PI)*12.0+0.5)/6.0);return dot(c,c)<0.05?hue(k)*0.35:vec3(1.0,0.6,0.25)*0.14;}
vec4 floorArt(vec2 p){return vec4(0);}
#endif

#if SCENE==15
vec3 hut(vec3 p){p-=vec3(0.68,0,-0.25);p.xz=rot(p.xz,0.3);return p;}
vec2 map(vec3 p,float t){
  vec2 r=vec2(9.0,0.0);
  vec3 h=hut(p);
  r=put(r,sdBox(h-vec3(0,0.26,0),vec3(0.42,0.26,0.3),0.005)-uFx.x*0.008*cos(h.y*62.0),12.0);
  float s=dot(vec2(abs(h.x),h.y-0.92),vec2(0.68,0.733));
  r=put(r,max(max(s+0.08,abs(h.z)-0.3),0.5-h.y),12.0);
  r=put(r,max(max(abs(s)-0.045-0.012*noise(h*9.0),abs(h.z)-0.38),abs(h.x)-0.56)*0.9-0.01,24.0);
  r=put(r,sdBox(h-vec3(-0.17,0.19,0.3),vec3(0.1,0.18,0.02),0.004),13.0);
  if(uFx.x>0.02)r=put(r,sdTorus((h-vec3(-0.17,0.26,0.335)).xzy,0.05,0.016+0.006*cos(atan(h.x+0.17,h.y-0.26)*12.0)),7.0);
  vec3 w=h-vec3(0.17,0.29,0.3);
  r=put(r,sdBox(w,vec3(0.11,0.1,0.015),0.0),30.0);
  r=put(r,min(sdBox(w,vec3(0.012,0.1,0.024),0.0),sdBox(w,vec3(0.11,0.012,0.024),0.0)),24.0);
  r=put(r,sdBox(w-vec3(0,-0.115,0.01),vec3(0.14,0.018,0.035),0.006),24.0);
  r=put(r,sdCyl((h-vec3(0,0.63,0.3)).xzy,0.065,0.014),30.0);
  r=put(r,sdBox(h-vec3(0.26,0.86,-0.02),vec3(0.06,0.17,0.06),0.004),29.0);r=put(r,sdBox(h-vec3(0.26,1.04,-0.02),vec3(0.075,0.025,0.075),0.02),24.0);
  vec3 m=p-vec3(-0.68,0,0.25);
  float b=smin(smin(length(m-vec3(0,0.23,0))-0.27,length(m-vec3(0,0.6,0))-0.2,0.05),length(m-vec3(0,0.9,0))-0.145,0.04);
  r=put(r,b,24.0);
  r=put(r,sdCyl(m-vec3(0,1.01,0),0.175,0.008)-0.008,25.0);r=put(r,sdCyl(m-vec3(0,1.12,0),0.105,0.11)-0.008,25.0);r=put(r,sdCyl(m-vec3(0,1.045,0),0.112,0.025),13.0);
  r=put(r,(sdTorus(m-vec3(0,0.765,0),0.15,0.036)+uFx.x*0.006*cos(atan(m.x,m.z)*22.0))*0.8,13.0);
  r=put(r,sdBox(m-vec3(0.08,0.66,0.19),vec3(0.035,0.11,0.014),0.01),13.0);
  r=put(r,sdEll(m-vec3(0,0.9,0.2),vec3(0.026,0.026,0.09))*0.8,16.0);
  r=put(r,length(vec3(abs(m.x)-0.05,m.y-0.95,m.z-0.13))-0.02,25.0);
  r=put(r,length(vec3(m.x,m.y-0.52-0.1*clamp(floor((m.y-0.52)/0.1+0.5),0.0,1.0),m.z-0.195))-0.018,25.0);
  r=put(r,sdCapsule(vec3(abs(m.x),m.yz),vec3(0.16,0.64,0),vec3(0.42,0.86+0.02*sin(t*2.0),0.05),0.014),12.0);
  float e=step(0.0,p.x);r=fir(r,vec3(abs(p.x)-1.62,p.y,p.z+0.45),0.95-0.15*e);
  vec3 c=p-vec3(-0.06,0,0.55);float st=step(0.5,fract((c.y+c.x*0.7)*9.0));
  r=put(r,min(sdCapsule(c,vec3(0),vec3(0,0.38,0),0.024),max(length(vec2(length(c.xy-vec2(0.07,0.38))-0.07,c.z))-0.024,0.38-c.y)),st>0.5?13.0:24.0);
  return r;
}
vec3 glowAt(vec3 p,float t){vec3 h=hut(p);vec3 w=vec3(clamp(h.x,0.09,0.25),clamp(h.y,0.22,0.36),0.34)-h;w=near(w,(vec3(0,0.63,0.34)-h)*1.3);w.xz=rot(w.xz,-0.3);return w;}
vec3 glowCol(vec3 p,float t){return vec3(1.0,0.6,0.22)*0.42;}
vec4 floorArt(vec2 p){float n=noise(vec3(p*3.0,0.0));return vec4(vec3(0.82,0.88,0.96)*(0.8+0.25*n),0.85*smoothstep(2.6,0.9,length(p*vec2(0.62,1.0))+n*0.4));}
#endif

#if SCENE==16
vec2 map(vec3 p,float t){
  vec2 r=vec2(9.0,0.0);
  vec2 q=ring(p.xz,8.0);float k=ringId(p.xz,8.0);
  r=put(r,(sdCapsule(vec3(q.x,p.y,q.y),vec3(0.46,0.02,0),vec3(-0.06,0.62+0.1*hash1(k),0.02),0.052)+uFx.x*0.012*(noise(p*vec3(22.0,9.0,22.0))-0.5))*0.8,12.0);
  float R=length(p.xz);float w=0.05*sin(p.y*7.0-t*7.0)+0.035*sin(p.y*13.0-t*11.0+1.7);
  float n=noise(vec3(p.x*5.0,p.y*4.0-t*3.2,p.z*5.0))-0.5;
  float y=p.y-0.12;float f=length(vec2(p.x+w*smoothstep(0.1,0.7,y),p.z))-0.3*smoothstep(-0.1,0.18,y)*(1.0-smoothstep(0.12,1.08,y))-0.16*n*smoothstep(0.0,0.4,y);
  vec2 g=ring(rot(p.xz,0.35),5.0);float gi=ringId(rot(p.xz,0.35),5.0);float gh=0.42+0.22*hash1(gi+3.0)+0.05*sin(t*6.0+gi*2.0);
  float tong=length(vec2(g.x-0.17+0.12*y+0.5*w*y,g.y+0.4*w))-0.085*smoothstep(-0.1,0.1,y)*(1.0-smoothstep(0.15,1.0,y/gh))-0.05*n*smoothstep(0.0,0.4,y);
  f=max(smin(f,tong,0.05),abs(y-0.5)-0.52);
  r=put(r,f*0.42,39.0);
  q=ring(p.xz,15.0);r=put(r,sdEll(vec3(q.x-0.62,p.y-0.05,q.y),vec3(0.1,0.09,0.11))+uFx.x*0.02*(noise(p*14.0)-0.5),25.0);
  float s=p.x<0.0?-1.0:1.0;vec3 e=vec3(abs(p.x),p.yz);
  r=cane(r,e,vec3(1.42,0.0,-0.3),vec3(1.24,1.12,-0.3),0.03);r=cane(r,e,vec3(1.56,0.0,-0.35),vec3(1.62,1.2,-0.4),0.03);
  vec3 b=p-vec3(s*1.14,0,0.42);
  r=put(r,max(length(vec2(length(b.xz),(b.y-0.22)*1.4))-0.28,b.y-0.16)*0.7,1.0);
  r=put(r,(sdEll(b-vec3(0,0.15,0),vec3(0.24,0.13,0.24))+uFx.x*0.05*(noise(b*24.0)-0.5))*0.6,s<0.0?15.0:21.0);
  return r;
}
vec3 ember(vec3 p,float t){float k=floor(p.x/0.24+0.5);float h=hash1(k*3.1);float u=fract(t*(0.22+0.2*h)+h);return vec3(k*0.24*(0.35+0.75*u)+0.06*sin(t*3.0+k),0.55+0.95*u,0.12*sin(k*2.0));}
vec3 glowAt(vec3 p,float t){vec3 a=vec3(0,clamp(p.y,0.18,0.62),0)-p;return near(a*max(1.0-0.13/max(length(a),0.14),0.1),(ember(p,t)-p)*2.2);}
vec3 glowCol(vec3 p,float t){return vec3(1.0,0.4,0.08)*(0.5+0.08*sin(t*8.0)+0.04*sin(t*19.0));}
vec4 floorArt(vec2 p){float R=length(p);return vec4(vec3(1.0,0.35,0.05)*(0.4+0.5*noise(vec3(p*14.0,uTime*0.6))),smoothstep(0.62,0.3,R)*0.8);}
#endif

#if SCENE==17
vec2 map(vec3 p,float t){
  vec2 r=vec2(9.0,0.0);
  vec3 q=p-vec3(0,0.2,0);float a=atan(q.x,q.z);
  float d=smin(sdEll(q-vec3(0,0.3,0),vec3(0.42,0.31,0.42)),sdCyl(q-vec3(0,0.6,0),0.24,0.06)-0.01,0.12);
  r=put(r,d*0.85,1.0);r=put(r,sdTorus(q-vec3(0,0.67,0),0.27,0.03),1.0);
  if(uFx.x>0.02){float z=abs(mod(a*8.0/PI,1.0)-0.5);r=put(r,(length(vec2(length(q.xz)-0.42,q.y-0.27-z*0.14))-0.013)*0.6,24.0);
    vec2 g=ring(q.xz,16.0);r=put(r,length(vec3(g.x-0.425,q.y-0.42,g.y))-0.02,13.0);}
  float fo=sdEll(q-vec3(0,0.69,0),vec3(0.26,0.13,0.26));
  vec2 u=ring(rot(q.xz,0.5),5.0);float ui=ringId(rot(q.xz,0.5),5.0);
  fo=smin(fo,sdCapsule(vec3(u.x,q.y,u.y),vec3(0.27,0.7,0),vec3(0.35-0.02*sin(ui*3.0),0.5+0.07*sin(ui*2.3),0),0.05),0.07);
  r=put(r,(fo+uFx.x*0.03*(noise(q*15.0+vec3(0,-t*0.5,0))-0.5))*0.6,24.0);
  vec2 g=ring(p.xz,3.0);r=put(r,sdBox(vec3(g.x-0.3,p.y-0.09,g.y),vec3(0.11,0.09,0.14),0.02),29.0);
  g=ring(rot(p.xz,1.05),6.0);r=flame(r,vec3(g.x-0.17,p.y-0.1,g.y),0.85,t);
  vec3 e=vec3(abs(p.x),p.yz);
  r=cane(r,e,vec3(1.2,0,-0.35),vec3(0.5,1.2,-0.45),0.032);r=cane(r,e,vec3(1.36,0,-0.35),vec3(1.16,1.2,-0.4),0.032);
  float s=p.x<0.0?-1.0:1.0;vec3 b=p-vec3(s*0.88,0,0.42);
  if(s<0.0){r=put(r,length(b-vec3(0,0.13,0))-0.14+uFx.x*0.012*noise(b*vec3(40.0,12.0,40.0)),12.0);r=put(r,length(b-vec3(0.24,0.09,0.12))-0.095,16.0);}
  else{float k=clamp(floor(b.x/0.075+0.5),-2.0,2.0);vec3 c=vec3(b.x-k*0.075,b.y-0.1-0.9*b.z*b.z,b.z);r=put(r,sdCapsule(c,vec3(0,0,-0.2),vec3(0,0,0.2),0.042)*0.8,33.0);}
  r=put(r,length(p-vec3(0,0.98,-1.3))-0.42,30.0);
  return r;
}
vec3 glowAt(vec3 p,float t){vec3 s=vec3(0,0.98,-1.05)-p;float l=length(s);return near(vec3(0,0.14,0.16)-p,s*max(l-0.4,0.12)/max(l,0.001)*1.6);}
vec3 glowCol(vec3 p,float t){return p.y>0.45?vec3(1.0,0.6,0.2)*0.4:vec3(1.0,0.45,0.1)*0.7;}
vec4 floorArt(vec2 p){
  p-=vec2(0,0.2);vec2 g=rot(p,0.785)*3.4;vec2 f=abs(fract(g)-0.5);float R=length(p);
  float l=smoothstep(0.07,0.03,abs(length(f)-0.36))+smoothstep(0.1,0.06,length(f));
  return vec4(vec3(1.0,0.97,0.92),clamp(l,0.0,1.0)*step(max(abs(g.x),abs(g.y)),4.0)*step(0.35,R)*0.85);
}
#endif

#if SCENE==18
vec3 jet(vec3 p,float k,float t){p-=vec3(1.16-0.26*abs(k)+0.03*sin(t*0.9+k),1.0+k*0.25+0.012*sin(t*1.7+k*2.0),-0.75);p.xy=rot(p.xy,-0.1-k*0.06);p.yz=rot(p.yz,0.5);return p;}
vec2 map(vec3 p,float t){
  vec2 r=vec2(9.0,0.0);
  vec3 c=p-vec3(-0.12,0.62,-0.25);float R=length(c.xy);
  r=put(r,length(vec2(max(abs(R-0.5)-0.035,0.0),max(abs(c.z)-0.03,0.0)))-0.014,1.0);
  r=put(r,max(abs(R-0.5)-0.018,abs(c.z)-0.052),25.0);
  vec2 q=ring(c.xy,24.0);
  r=put(r,(length(vec2(q.y,c.z))-0.004-0.013*smoothstep(0.02,0.16,q.x)*smoothstep(0.48,0.2,q.x)+max(q.x-0.49,0.0))*0.8,1.0);
  if(uFx.x>0.02){q=ring(rot(c.xy,0.1309),24.0);r=put(r,length(vec3(q.x-0.45,q.y,c.z))-0.015,1.0);}
  r=put(r,sdCyl(c.xzy,0.075,0.045)-0.012,1.0);
  r=put(r,sdCyl(p-vec3(-0.12,0.045,-0.25),0.34,0.045)-0.008,18.0);r=put(r,sdCyl(p-vec3(-0.12,0.015,-0.25),0.46,0.02)-0.008,18.0);
  float k=clamp(floor((p.y-1.0-0.1*(p.x-1.16))/0.25+0.5),-1.0,1.0);vec3 j=jet(p,k,t);
  r=put(r,(sdEll(j,vec3(0.2,0.03,0.03)))*0.8,24.0);r=put(r,sdEll(j-vec3(0.07,0.024,0),vec3(0.055,0.018,0.016))*0.8,25.0);
  vec3 w=vec3(j.x+0.035,j.y,abs(j.z));
  r=put(r,max(max(dot(w.xz-vec2(0.06,0.02),vec2(0.72,0.69)),-w.x-0.05),abs(w.y)-0.005)*0.8,24.0);
  r=put(r,max(max(dot(j.xy-vec2(-0.09,0.03),vec2(0.7,0.71))-0.03,-j.x-0.17),max(abs(j.z)-0.005,-j.y))*0.8,1.0);
  float l=-j.x-0.19;float n=noise(vec3(p.x*6.0+t*2.4,p.yz*7.0+k*5.0))-0.5;
  r=put(r,(length(j.yz)-0.018-0.05*smoothstep(0.0,1.3,l)-0.07*n*smoothstep(0.0,0.7,l)+max(-l,0.0))*0.5,k>0.5?26.0:(k<-0.5?27.0:24.0));
  float s=clamp(floor(abs(p.x)/0.42+0.5),2.0,5.0);float sg=p.x<0.0?-1.0:1.0;vec3 f=p-vec3(sg*s*0.42,0,0.35-0.12*s);
  r=put(r,sdCapsule(f,vec3(0),vec3(0,0.5,0),0.011),1.0);r=put(r,length(f-vec3(0,0.51,0))-0.02,1.0);
  vec3 g=f-vec3(0.115,0.41,0.012*sin(f.x*22.0-t*5.0+s));
  r=put(r,sdBox(g,vec3(0.105,0.07,0.004),0.0)*0.6,g.y>0.024?26.0:(g.y<-0.024?27.0:24.0));
  return r;
}
vec3 glowAt(vec3 p,float t){vec2 q=p.xy-vec2(-0.12,0.62);q*=0.5/max(length(q),0.001);return vec3(vec2(-0.12,0.62)+q,-0.12)-p;}
vec3 glowCol(vec3 p,float t){return mix(vec3(0.5,0.65,1.0),uAccent,0.35)*0.32;}
vec4 floorArt(vec2 p){float x=abs(p.x+0.12);float w=smoothstep(0.02,0.01,abs(x-0.62));return vec4(x<0.62?vec3(0.35,0.12,0.06):vec3(0.03,0.16,0.03)*(0.7+0.6*noise(vec3(p*18.0,0.0))),mix(0.85,1.0,w)*smoothstep(3.0,1.4,length(p)));}
#endif

#if SCENE==19
vec2 map(vec3 p,float t){
  vec2 r=vec2(9.0,0.0);
  vec3 b=p-vec3(0,0,-0.25);float ax=abs(b.x);
  float w=sdBox(b-vec3(0,0.21,-0.1),vec3(2.6,0.21,0.1),0.0);
  float mx=mod(b.x,0.12)-0.06;w=min(w,max(max(abs(mx)-0.04,abs(b.z+0.02)-0.02),abs(b.y-0.45)-0.045+abs(mx)*0.7));
  float g=sdBox(b-vec3(0,0.32,0),vec3(0.3,0.32,0.18),0.0);
  g=max(g,-max(length(vec2(b.x,max(b.y-0.26,0.0)*0.85))-0.13,0.05-b.z));
  if(uFx.x>0.02){g=max(g,-max(abs(length(vec2(b.x,max(b.y-0.26,0.0)*0.85))-0.19)-0.012,0.165-b.z));
    w=max(w,-max(max(abs(mod(b.x+0.12,0.24)-0.12)-0.05,abs(b.y-0.22)-0.09),-0.02-b.z));}
  r=put(r,min(w,g)*0.9,29.0);
  vec3 o=vec3(ax-0.4,b.y,b.z-0.04);float a=mod(atan(o.x,o.z)+PI/8.0,PI/4.0)-PI/8.0;float oc=length(o.xz)*cos(a);
  r=put(r,max(oc-0.125,abs(o.y-0.36)-0.36),29.0);
  if(uFx.x>0.02){float ri=abs(o.y-0.35);ri=min(abs(o.y-0.7),min(abs(o.y-0.5),ri));r=put(r,max(oc-0.138,ri-0.014),24.0);}
  r=put(r,max(oc-0.16,abs(o.y-0.735)-0.012),24.0);
  r=put(r,max(abs(oc-0.1)-0.014,max(abs(o.y-0.79)-0.05,0.024-abs(o.x))),24.0);
  r=put(r,max(sdEll(o-vec3(0,0.85,0),vec3(0.125,0.125,0.125)),0.84-o.y),24.0);r=put(r,sdCapsule(o,vec3(0,0.96,0),vec3(0,1.04,0),0.01),1.0);
  float k=clamp(floor(b.x/0.1+0.5),-2.0,2.0);vec3 c=b-vec3(k*0.1,0.68,0.1);
  r=put(r,sdCyl(c,0.036,0.045),29.0);r=put(r,max(length(c-vec3(0,0.05,0))-0.042,0.05-c.y),24.0);
  r=put(r,sdCapsule(b,vec3(0,0.6,0),vec3(0,1.42,0),0.013),1.0);r=put(r,length(b-vec3(0,1.43,0))-0.024,1.0);
  float fx=b.x-0.012;float wv=0.05*sin(fx*9.0-t*4.0)*smoothstep(0.0,0.3,fx);vec3 f=b-vec3(0.3,1.21+0.02*sin(fx*6.0-t*3.0)*fx,wv);
  float ba=f.y>0.063?26.0:(f.y<-0.063?27.0:24.0);
  float R=length(f.xy);float ch=min(abs(R-0.05)-0.006,max(R-0.05,abs(sin(atan(f.y,f.x)*12.0))*R*0.08-0.0025));
  r=put(r,sdBox(f,vec3(0.285,0.19,0.004),0.0)*0.65,ch<0.0?34.0:ba);
  float s=clamp(floor(ax/0.4+0.5),2.0,4.0);vec3 l=p-vec3((p.x<0.0?-1.0:1.0)*s*0.4,0,0.35);
  r=put(r,sdCapsule(l,vec3(0),vec3(0,0.24,0),0.013),1.0);r=put(r,length(l-vec3(0,0.28,0))-0.045,30.0);
  return r;
}
vec3 glowAt(vec3 p,float t){float s=clamp(floor(abs(p.x)/0.4+0.5),2.0,4.0);return near(vec3((p.x<0.0?-1.0:1.0)*s*0.4,0.28,0.35)-p,(vec3(0,0.2,-0.05)-p)*0.9);}
vec3 glowCol(vec3 p,float t){return vec3(1.0,0.66,0.3)*0.6;}
vec4 floorArt(vec2 p){float x=abs(p.x);return vec4(x<0.36?vec3(0.5,0.32,0.2):vec3(0.03,0.2,0.03)*(0.7+0.7*noise(vec3(p*20.0,0.0))),0.85*smoothstep(3.0,1.4,length(p)));}
#endif

#if SCENE==20
vec2 aim(vec3 p){p-=vec3(-0.5,0.62,0.1);return rot(p.xy,-0.42);}
vec2 map(vec3 p,float t){
  vec2 r=vec2(9.0,0.0);
  vec2 q=aim(p);float z=p.z-0.1;float R=length(vec2(q.y,z));float a=atan(q.y,z);
  float push=0.12+0.08*sin(t*1.3);
  r=put(r,max(R-0.115,abs(q.x)-0.5)-0.012,1.0);
  if(uFx.x>0.02){float b=clamp(floor(q.x/0.2+0.5),-2.0,2.0);r=put(r,length(vec2(R-0.125,q.x-b*0.2))-0.02,abs(mod(b+4.0,2.0))<0.5?2.0:3.0);
    float v=mod(a+q.x*7.0,PI/3.0)-PI/6.0;r=put(r,max(abs(v)*0.12-0.018,abs(R-0.13)-0.006)+max(abs(q.x)-0.48,0.0),26.0);}
  float cone=mix(0.115,0.035,clamp((q.x-0.5)/0.22,0.0,1.0));r=put(r,max(R-cone,abs(q.x-0.62)-0.13)*0.8,1.0);
  r=put(r,max(R-0.032,abs(q.x+0.55+push)-0.22),24.0);r=put(r,length(vec2(length(q+vec2(0.78+push,0))-0.075,z))-0.024,13.0);
  vec2 n=vec2(0.76*cos(0.42),0.76*sin(0.42))+vec2(-0.5,0.62);
  float x=p.x-n.x;float y=p.y-(n.y+0.45*x-0.62*x*x);
  float w=noise(vec3(x*6.0-t*7.0,p.y*7.0,p.z*7.0))-0.5;
  float j=length(vec2(y*0.8,p.z-0.1))-0.028-0.13*smoothstep(0.0,1.3,x)-0.24*w*smoothstep(0.0,0.8,x)+max(-x,0.0);
  r=put(r,j*0.42,8.0+fract(0.92+x*0.42+0.12*w)*0.99);
  float k=clamp(floor((p.x-0.1)/0.27+0.5),-5.0,5.0);vec3 b=p-vec3(0.1+k*0.27,0.095,0.62+0.12*sin(k*2.4));
  r=put(r,length(b)-0.1,8.0+hash1(k+7.0)*0.99);r=put(r,sdCyl(b-vec3(0,0.11,0),0.018,0.018),8.0+hash1(k+7.0)*0.99);
  vec3 u=p-vec3(-1.3,0,-0.35);float H=clamp(u.y/0.5,0.0,1.0);float o=length(u.xz)-mix(0.2,0.28,H);
  r=put(r,max(max(o,-(o+0.02)),abs(u.y-0.25)-0.25)*0.8,1.0);r=put(r,sdTorus(u-vec3(0,0.5,0),0.28,0.02),1.0);r=put(r,max(o,abs(u.y-0.4+0.01*sin(u.x*20.0+t*3.0))-0.01),20.0);
  return r;
}
vec3 glowAt(vec3 p,float t){float x=clamp(p.x,0.5,1.8)-0.194;return vec3(x+0.194,0.93+0.45*x-0.62*x*x,0.1)-p;}
vec3 glowCol(vec3 p,float t){return hue(0.92+clamp(p.x-0.194,0.2,1.6)*0.42)*0.22;}
vec4 floorArt(vec2 p){float n=fbm(vec3(p*2.4,2.0));float h=fbm(vec3(p*1.2+5.0,7.0));return vec4(hue(h*2.6),smoothstep(0.45,0.62,n)*0.9);}
#endif

#if SCENE==21
vec3 lamp2(vec3 p,float t){vec2 s=vec2(0.05*sin(t*1.1),0.0);return p-vec3(0.27+s.x,0.62,0.0);}
vec2 fanous(vec2 r,vec3 q,float s,float glass){
  q/=s;float a=mod(atan(q.x,q.z)+PI/6.0,PI/3.0)-PI/6.0;float R=length(q.xz)*cos(a);float L=length(q.xz)*sin(a);
  r=put(r,max(R-0.12-0.03*cos(q.y*7.0),abs(q.y)-0.17)*0.8*s,glass);
  r=put(r,max(length(vec2(abs(L)-0.075,R-0.135-0.03*cos(q.y*7.0)))-0.012,abs(q.y)-0.18)*0.7*s,1.0);
  r=put(r,max(R-0.17,abs(abs(q.y)-0.18)-0.016)*0.9*s,1.0);
  r=put(r,max(R-0.15*(1.0-(q.y-0.19)/0.16),abs(q.y-0.27)-0.08)*0.6*s,1.0);
  return put(r,sdTorus((q-vec3(0,0.39,0)).xzy,0.04,0.011)*s,1.0);
}
vec2 map(vec3 p,float t){
  vec2 r=vec2(9.0,0.0);
  vec3 m=p-vec3(-0.06,0.72,-0.1);m.xy=rot(m.xy,0.35);
  float o=length(m.xy)-0.6;float i=length(m.xy-vec2(0.21,0.0))-0.47;float c=max(o,-i);
  float th=0.09*smoothstep(0.0,0.2,-c)+0.02;
  r=put(r,(max(c,abs(m.z)-th)-0.012-uFx.x*0.006*smoothstep(0.7,1.0,sin(atan(m.y,m.x)*30.0)*sin(length(m.xy)*60.0)))*0.6,1.0);
  if(uFx.x>0.02){float ar=clamp(atan(m.y,m.x+0.0001),-9.0,9.0);vec2 q=ring(m.xy,34.0);r=put(r,length(vec3(q.x-0.545,q.y,abs(m.z)-0.085))-0.019+max(m.x+0.02,0.0),30.0);}
  vec3 l=lamp2(p,t);
  r=fanous(r,l,0.95,6.0);r=put(r,sdCapsule(l,vec3(0,0.4,0),vec3(-0.02,0.72,-0.05),0.006),1.0);
  float s=p.x<0.0?-1.0:1.0;vec3 f=p-vec3(s*1.18,0.27,0.22);r=fanous(r,f,1.35,s<0.0?14.55:14.12);
  vec3 g=vec3(abs(p.x)-0.95,p.y-1.12,p.z+0.3);g.xz=rot(g.xz,0.6*sin(t*0.7));
  r=put(r,max(star5(g.xy,0.1),abs(g.z)-0.03*(1.0-length(g.xy)*5.0))*0.6,30.0);
  vec3 h=vec3(abs(p.x)-1.55,p.y-0.88-0.02*sin(t),p.z+0.4);h.xz=rot(h.xz,0.6*sin(1.0-t*0.6));
  r=put(r,max(star5(h.xy,0.07),abs(h.z)-0.02*(1.0-length(h.xy)*7.0))*0.6,30.0);
  r=put(r,min(length(vec2(length(p.xz-vec2(sign(p.x)*0.95,-0.3)),0.0)),length(p.xz-vec2(sign(p.x)*1.55,-0.4)))-0.004+max(1.0-p.y,0.0)*0.6,1.0);
  r=put(r,sdCyl(p-vec3(-0.06,0.05,-0.1),0.34,0.05)-0.01,4.0);r=put(r,sdCyl(p-vec3(-0.06,0.1,-0.1),0.36,0.008)-0.006,1.0);
  return r;
}
vec3 glowAt(vec3 p,float t){vec3 l=-lamp2(p,t);float s=p.x<0.0?-1.0:1.0;vec3 f=vec3(s*1.18,0.27,0.22)-p;vec3 a=near(l,f);float d=length(a);return a*max(1.0-0.1/max(d,0.11),0.12);}
vec3 glowCol(vec3 p,float t){return abs(p.x)>0.8?(p.x<0.0?vec3(0.1,0.75,0.8):vec3(1.0,0.45,0.1))*0.32:mix(uAccent,vec3(1.0,0.6,0.2),0.5)*0.4;}
vec4 floorArt(vec2 p){float a=atan(p.y-0.1,p.x);float R=length(p-vec2(0,0.1));float s=R*cos(mod(a+PI/8.0,PI/4.0)-PI/8.0);float s2=R*cos(mod(a,PI/4.0)-PI/8.0);float l=smoothstep(0.02,0.008,abs(s-0.9))+smoothstep(0.02,0.008,abs(s2-0.9))+smoothstep(0.018,0.007,abs(R-1.12));return vec4(uAccent,clamp(l,0.0,1.0)*0.8);}
#endif

#if SCENE==22
vec2 map(vec3 p,float t){
  vec2 r=vec2(9.0,0.0);
  vec3 q=p-vec3(0,0.3,0.0);q.yz=rot(q.yz,-0.28);float R=length(q.xz);float a=atan(q.x,q.z);
  r=put(r,sdCyl(q,0.86,0.018)-0.012,1.0);r=put(r,(sdTorus(q-vec3(0,0.05,0),0.86,0.035)+uFx.x*0.009*cos(a*48.0))*0.8,1.0);
  if(uFx.x>0.02){vec2 g=ring(q.xz,28.0);r=put(r,length(vec3(g.x-0.75,q.y-0.025,g.y))-0.022,2.0);}
  vec3 b=q-vec3(0,0.05,0.3);float L=length(b.xz);vec2 e=ring(b.xz,12.0);
  r=put(r,sdCyl(b,0.17+0.015*cos(atan(b.x,b.z)*20.0)*uFx.x,0.022)-0.008,1.0);
  r=put(r,sdEll(vec3(e.x-0.115,b.y-0.035,e.y),vec3(0.055,0.03,0.028))*0.8,13.0);
  r=put(r,sdEll(b-vec3(0,0.045,0),vec3(0.06,0.045,0.06)),6.0);
  float th=length(vec2(b.y,b.z-0.05*sin(b.x*9.0)))-0.018-uFx.x*0.006*cos(b.x*70.0);r=put(r,max(th,abs(abs(b.x)-0.42)-0.25)*0.7,13.0);
  float s=q.x<0.0?-1.0:1.0;vec3 c=q-vec3(s*0.42,0.0,-0.12);
  r=put(r,max(length(vec2(length(c.xz),(c.y-0.17)*1.2))-0.19,c.y-0.13)*0.75,1.0);
  r=put(r,(sdEll(c-vec3(0,0.12,0),vec3(0.16,0.075,0.16))+uFx.x*0.012*(noise(c*(s<0.0?70.0:40.0))-0.5))*0.8,s<0.0?13.0:24.0);
  vec3 l=q-vec3(0,0.03,-0.42);float k=clamp(floor(l.x/0.17+0.5),-1.0,1.0);
  float ld=length(l-vec3(k*0.17,0.09,0.03))-0.09;ld=min(ld,length(vec3(abs(l.x)-0.085,l.y-0.225,l.z))-0.09);ld=min(ld,length(l-vec3(0,0.36,-0.02))-0.09);
  r=put(r,ld+uFx.x*0.008*noise(q*60.0),35.0);
  r=put(r,sdCyl(p-vec3(0,0.05,-0.1),0.4,0.05)-0.01,12.0);
  r=diya(r,vec3(abs(p.x)-1.32,p.y,p.z-0.25),0.85,t+s);
  r=put(r,marigold(vec3(abs(p.x)-1.0,p.y-0.08,p.z-0.72),0.46),16.0);
  r=diya(r,q-vec3(0,0.02,-0.05),0.42,t);
  return r;
}
vec3 glowAt(vec3 p,float t){float s=p.x<0.0?-1.0:1.0;return near(vec3(s*1.32,0.33,0.52)-p,vec3(0,0.52,0.1)-p);}
vec3 glowCol(vec3 p,float t){return vec3(1.0,0.52,0.16)*(0.62+0.06*sin(t*9.0));}
vec4 floorArt(vec2 p){float R=length(p);float a=atan(p.y,p.x);float e=R-1.12-0.12*abs(cos(a*8.0));float l=smoothstep(0.02,0.007,abs(e))+smoothstep(0.02,0.007,abs(R-1.34));return vec4(mix(uTag,vec3(1.0,0.95,0.85),clamp(l,0.0,1.0)),max(clamp(l,0.0,1.0),smoothstep(0.02,0.0,e)*0.7));}
#endif

#if SCENE==23
vec3 seat(vec3 p,float t){p-=vec3(0,1.32,0);p.yz=rot(p.yz,0.13*sin(t*1.2));return p+vec3(0,0.92,0);}
vec2 map(vec3 p,float t){
  vec2 r=vec2(9.0,0.0);
  vec3 e=vec3(abs(p.x)-1.02,p.y,p.z);
  r=put(r,sdCyl(e-vec3(0,0.64,0),0.05+uFx.x*0.012*cos(e.y*36.0),0.64)*0.8,1.0);r=put(r,sdCyl(e-vec3(0,0.03,0),0.17,0.03)-0.015,1.0);r=put(r,sdCyl(e-vec3(0,0.1,0),0.11,0.03)-0.015,1.0);
  r=put(r,sdEll(e-vec3(0,1.38,0),vec3(0.075,0.1,0.075))*0.8,1.0);
  float arch=length(vec2(p.y-1.26-0.12*cos(clamp(p.x,-1.0,1.0)*PI*0.5)-uFx.x*0.012*cos(p.x*50.0),p.z))-0.045+max(abs(p.x)-1.02,0.0);r=put(r,arch*0.8,1.0);
  vec3 q=seat(p,t);vec3 w=vec3(abs(q.x)-0.55,q.y,abs(q.z)-0.16);
  r=put(r,length(w.xz)-0.012+max(max(w.y-0.95,-w.y),0.0),1.0);
  float k=clamp(floor(q.y/0.13+0.5),1.0,6.0);r=put(r,marigold(vec3(w.x,q.y-k*0.13,w.z),0.27),mod(k,2.0)<0.5?16.0:13.0);
  r=put(r,sdBox(q,vec3(0.64,0.03,0.24),0.012),1.0);
  r=put(r,(sdBox(q-vec3(0,0.075,0),vec3(0.52,0.05,0.2),0.045)+uFx.x*0.006*cos(q.x*60.0)*cos(q.z*60.0)),13.0);
  vec3 b=vec3(abs(q.x)-0.43,q.y-0.2,q.z);r=put(r,sdCapsule(b.yxz,vec3(0,0,-0.15),vec3(0,0,0.15),0.08)*0.9,2.0);r=put(r,length(vec3(b.x,b.y,abs(b.z)-0.24))-0.03,1.0);
  if(uFx.x>0.02){float n=clamp(floor(q.x/0.08+0.5),-7.0,7.0);r=put(r,sdEll(q-vec3(n*0.08,-0.07,0.23),vec3(0.018,0.045,0.018))*0.8,1.0);}
  vec3 h=q-vec3(-0.02,0.16,0.06);h.xz=rot(h.xz,0.25);h.xy=rot(h.xy,-0.12);
  float fl=length(h.yz)-0.03;if(uFx.x>0.02)fl=max(fl,-(length(vec3(h.x-clamp(floor(h.x/0.05+0.5),-1.0,4.0)*0.05,h.y-0.02,h.z-0.022))-0.013));
  r=put(r,max(fl,abs(h.x)-0.29)*0.8,12.0);r=put(r,max(length(h.yz)-0.036,abs(abs(h.x)-0.25)-0.02),1.0);
  vec3 v=q-vec3(0.2,0.36,0.0);v.xy=rot(v.xy,0.5);
  r=put(r,max(sdEll(v,vec3(0.1,0.16,0.09)),abs(v.z)-0.006)*0.7,28.0);r=put(r,max(length((v.xy-vec2(0,0.03))*vec2(1.3,1.0))-0.075,abs(v.z)-0.011),33.0);r=put(r,max(length((v.xy-vec2(0,0.03))*vec2(1.3,1.0))-0.052,abs(v.z)-0.015),8.55);r=put(r,max(length(v.xy-vec2(0,0.015))-0.026,abs(v.z)-0.019),25.0);
  r=put(r,sdCapsule(v,vec3(0,-0.24,0),vec3(0,0,0),0.007),28.0);
  float s=p.x<0.0?-1.0:1.0;vec3 m=p-vec3(s*1.42,0,0.32);
  r=put(r,smin(sdEll(m-vec3(0,0.18,0),vec3(0.22,0.18,0.22)),sdCyl(m-vec3(0,0.37,0),0.1,0.04)-0.01,0.08)*0.9,11.0);r=put(r,sdTorus(m-vec3(0,0.41,0),0.12,0.02),1.0);r=put(r,sdEll(m-vec3(0,0.42,0),vec3(0.1,0.07,0.1))*0.8,24.0);
  if(uFx.x>0.02){vec2 g=ring(m.xz,14.0);r=put(r,length(vec3(g.x-0.215,m.y-0.22,g.y))-0.015,24.0);}
  r=diya(r,vec3(abs(p.x)-0.62,p.y,p.z-0.52),0.5,t+s);
  return r;
}
vec3 glowAt(vec3 p,float t){float s=p.x<0.0?-1.0:1.0;return vec3(s*0.62,0.19,0.68)-p;}
vec3 glowCol(vec3 p,float t){return vec3(1.0,0.54,0.17)*(0.8+0.08*sin(t*9.0));}
vec4 floorArt(vec2 p){float R=length(p*vec2(0.8,1.0));float a=atan(p.y,p.x*0.8);float e=R-0.72-0.1*abs(cos(a*8.0));float l=smoothstep(0.02,0.007,abs(e))+smoothstep(0.02,0.007,abs(R-0.95));return vec4(mix(uTag,vec3(1.0,0.95,0.85),clamp(l,0.0,1.0)),max(clamp(l,0.0,1.0),smoothstep(0.02,0.0,e)*0.6));}
#endif

#if SCENE==24
vec2 map(vec3 p,float t){
  vec2 r=vec2(9.0,0.0);
  vec3 d=p-vec3(0,0.52,-0.05);d.xz=rot(d.xz,0.72);d.xy=rot(d.xy,0.1);
  r=drum(r,d,0.44,0.34,13.0);
  vec3 b=vec3(abs(d.x)-0.2,d.yz);r=put(r,sdBox(p-vec3(0,0.06,-0.05),vec3(0.42,0.06,0.3),0.02),12.0);
  float s=p.x<0.0?-1.0:1.0;vec3 q=vec3(abs(p.x)-1.12,p.y,p.z-0.2);q.yz=rot(q.yz,-0.25);
  float a=atan(q.x,q.z);float R=length(q.xz);
  r=put(r,max(sdEll(q-vec3(0,0.34,0),vec3(0.3,0.32,0.3)),q.y-0.34)*0.9,1.0);
  r=put(r,sdCyl(q-vec3(0,0.345,0),0.285,0.012),R<0.12?25.0:24.0);r=put(r,sdTorus(q-vec3(0,0.345,0),0.295,0.026)-uFx.x*0.005*cos(a*30.0),13.0);
  if(uFx.x>0.02){float z=abs(mod(a*8.0/PI,1.0)-0.5)*2.0;r=put(r,(length(vec2(R-0.3+0.55*(0.34-q.y)*(0.34-q.y)*2.0,q.y-0.12-z*0.2))-0.01)*0.5,24.0);}
  float hit=0.05*abs(sin(t*5.0+s));
  r=put(r,sdCapsule(q,vec3(-0.05,0.4+hit,0.05),vec3(-0.32,0.66+hit,0.28),0.014),15.0);r=put(r,sdCapsule(q,vec3(0.06,0.4+0.05-hit,0.05),vec3(0.3,0.68-hit,0.24),0.014),15.0);
  vec3 f=vec3(abs(p.x)-0.7,p.y,p.z+0.55);r=put(r,sdCapsule(f,vec3(0),vec3(0,1.4,0),0.016),1.0);r=put(r,length(f-vec3(0,1.42,0))-0.03,1.0);
  vec3 c=vec3(p.x-(s*0.7+0.02),p.y-1.2,p.z+0.55-0.04*sin(p.x*12.0-t*4.0));
  r=put(r,max(max(-c.x,abs(c.y)-0.17+0.34*c.x),abs(c.z)-0.004)*0.6,26.0);r=put(r,max(max(-c.x,abs(abs(c.y)-0.16+0.34*c.x)-0.008),abs(c.z)-0.007)*0.6+max(c.x-0.45,0.0),1.0);
  float gx=clamp(p.x,-0.7,0.7);float k=clamp(floor(gx/0.1+0.5),-7.0,7.0)*0.1;r=put(r,marigold(p-vec3(k,1.36-0.2*(1.0-k*k/0.49),-0.5),0.32),mod(k*10.0+20.1,2.0)<1.0?16.0:33.0);
  r=put(r,marigold(vec3(abs(p.x)-0.58,p.y-0.09,p.z-0.62),0.5),16.0);
  return r;
}
vec3 glowAt(vec3 p,float t){float s=p.x<0.0?-1.0:1.0;return vec3(s*0.3,1.02,0.5)-p;}
vec3 glowCol(vec3 p,float t){return mix(uAccent,vec3(1.0,0.6,0.2),0.5)*(0.3+0.12*abs(sin(t*5.0)));}
vec4 floorArt(vec2 p){float n=fbm(vec3(p*2.6,3.0));vec3 c=mix(vec3(1.0,0.25,0.02),vec3(0.9,0.05,0.25),step(0.5,fbm(vec3(p*1.5,9.0))));return vec4(c,smoothstep(0.44,0.62,n)*0.8);}
#endif

#if SCENE==25
#define WATER
float keel(float x){return 0.1+0.045*x*x+0.62*pow(clamp((x-0.75)/0.95,0.0,1.0),2.2)+0.16*pow(clamp((-x-1.0)/0.8,0.0,1.0),2.0);}
vec2 map(vec3 p,float t){
  vec2 r=vec2(9.0,0.0);
  p.y-=0.015*sin(t*1.1);vec3 b=p-vec3(-0.1,0,0.15);b.xz=rot(b.xz,-0.12);b.xy=rot(b.xy,0.012*sin(t*0.9));
  float x=clamp(b.x,-1.75,1.72);float c=keel(x);float w=0.17*(1.0-pow(abs(x)/1.85,2.4))+0.018;
  vec2 s=vec2(b.z,b.y-c-0.04);
  float h=max(length(s*vec2(1.0,0.95))-w,s.y-0.03);h=max(h,-(length(s-vec2(0,0.02))-w+0.028))+max(abs(b.x)-1.72,0.0)*0.6;
  r=put(r,h*0.55,36.0);
  r=put(r,(length(vec2(abs(b.z)-sqrt(max(w*w-0.004,0.0002)),b.y-c-0.07))-0.014)*0.55+max(abs(b.x)-1.72,0.0),1.0);
  if(uFx.x>0.02){float k=clamp(floor(b.x/0.09+0.5),9.0,18.0)*0.09;r=put(r,(length(vec3(b.x-k,b.y-keel(k)-0.02,abs(b.z)-w*0.98))-0.02)*0.6,1.0);}
  r=put(r,length(b-vec3(1.7,keel(1.7)+0.08,0))-0.06,1.0);r=put(r,length(b-vec3(1.72,keel(1.7)+0.18,0))-0.035,13.0);
  float n=clamp(floor(b.x/0.17+0.5),-7.0,4.0);float sw=0.5*sin(t*2.0);vec3 o=vec3(b.x-n*0.17,b.y-0.3,b.z);o.xy=rot(o.xy,sw*0.35);
  r=put(r,sdCapsule(o,vec3(0,0.05,0.12),vec3(0,-0.26,0.4),0.009),15.0);r=put(r,sdEll(o-vec3(0,-0.27,0.41),vec3(0.028,0.075,0.016))*0.7,15.0);
  float j=clamp(floor((b.x+0.15)/0.62+0.5),-1.0,1.0);vec3 u=b-vec3(-0.15+j*0.62,0.2,0);u.xy=rot(u.xy,0.05*sin(t+j));
  r=put(r,sdCapsule(u,vec3(0),vec3(0,0.86,0),0.011),1.0);
  float R=length(u.xz);float a=atan(u.x,u.z);float cap=u.y-0.8+0.55*R*R+0.0*a;
  float um=max(max(abs(cap+0.01*uFx.x*cos(a*10.0))-0.014,R-0.29),-1.0);r=put(r,um*0.7,mod(floor(R/0.075)+step(0.5,abs(j)),2.0)<0.5?1.0:(abs(j)<0.5?13.0:2.0));
  if(uFx.x>0.02){vec2 g=ring(u.xz,18.0);r=put(r,(sdCapsule(vec3(g.x-0.285,u.y-0.755,g.y),vec3(0),vec3(0,-0.055,0),0.009))*0.8,1.0);}
  r=put(r,length(u-vec3(0,0.87,0))-0.026,1.0);
  vec3 m=vec3(abs(p.x)-1.75,p.y,p.z+0.9);float tr=length(vec2(m.x-0.12*sin(m.y*1.6),m.z))-0.04;r=put(r,max(tr,abs(m.y-0.6)-0.62)*0.8,12.0);
  vec3 l=m-vec3(0.12*sin(1.95),1.22,0);vec2 f=ring(l.xz,8.0);r=put(r,sdEll(vec3(f.x-0.24,l.y+f.x*f.x*1.7-0.09,f.y),vec3(0.28,0.02,0.05+0.012*cos(f.x*90.0)))*0.45,28.0);
  return r;
}
vec3 glowAt(vec3 p,float t){return vec3(-0.95,1.02,-1.9)-p;}
vec3 glowCol(vec3 p,float t){return vec3(1.0,0.72,0.3)*1.5;}
vec4 floorArt(vec2 p){vec2 g=vec2(p.x*3.0,p.y*7.0);vec2 i=floor(g);float h=hash1(dot(i,vec2(3.1,7.3)));vec2 q=fract(g)-0.5;float d=length(q*vec2(1.0,0.9));return vec4(mix(vec3(1.0,0.45,0.02),vec3(1.0,0.75,0.05),h),smoothstep(0.24,0.16,d)*step(0.8,h));}
#endif

#if SCENE==26
vec2 bow(vec3 p,float t){p-=vec3(-0.1,0.78,-0.05);return rot(p.xy,-0.5+0.03*sin(t*0.8));}
vec2 map(vec3 p,float t){
  vec2 r=vec2(9.0,0.0);
  vec2 q=bow(p,t);float z=p.z+0.05;float pull=0.05+0.03*sin(t*0.8);
  float y=clamp(q.y,-0.62,0.62);float c=0.3-0.85*y*y+0.95*pow(abs(y),5.0);
  float th=0.036-0.024*abs(y)/0.62;
  r=put(r,(length(vec3(q.x-c,q.y-y,z))-th-uFx.x*0.006*cos(y*70.0)*step(0.12,abs(y)))*0.62,1.0);
  r=put(r,(length(vec3(q.x-0.3,max(abs(q.y)-0.09,0.0),z))-0.047-uFx.x*0.005*cos(q.y*140.0))*0.8,13.0);
  r=put(r,(length(vec3(q.x-c,abs(q.y)-0.3,z))-0.045)*0.8,2.0);r=put(r,length(vec3(q.x-0.06,abs(q.y)-0.64,z))-0.032,1.0);
  r=put(r,sdCapsule(vec3(q.x,abs(q.y),z),vec3(0.06,0.63,0),vec3(-pull,0.0,0),0.006),30.0);
  r=put(r,sdCapsule(vec3(q,z),vec3(-pull,0,0),vec3(0.78,0,0),0.014),1.0);
  float hx=q.x-0.76;r=put(r,max(max(abs(q.y)-0.075+0.42*hx,-hx+abs(q.y)*0.35),abs(z)-0.03*(1.0-hx/0.2))*0.7,30.0);
  r=put(r,max(max(abs(abs(q.y)-0.03-0.0)-0.035,abs(q.x+pull-0.1+abs(q.y)*0.7)-0.09),min(abs(z)-0.005,9.0))*0.7,13.0);r=put(r,max(max(abs(abs(z)-0.03)-0.035,abs(q.x+pull-0.1+abs(z)*0.7)-0.09),abs(q.y)-0.005)*0.7,13.0);
  float a=atan(p.x+0.1,p.z);vec3 s=p-vec3(-0.1,0,-0.05);
  r=put(r,sdCyl(s-vec3(0,0.06,0),0.44+uFx.x*0.008*cos(a*34.0),0.06)-0.01,4.0);r=put(r,sdCyl(s-vec3(0,0.13,0),0.4,0.01)-0.008,1.0);r=put(r,sdCyl(s-vec3(0,0.18,0),0.2,0.05)-0.01,4.0);
  float k=ringId(s.xz,13.0);vec2 g=ring(s.xz,13.0);r=put(r,marigold(vec3(g.x-0.31,s.y-0.175,g.y),0.26),mod(k+20.0,2.0)<0.5?16.0:33.0);
  float sg=p.x<0.0?-1.0:1.0;
  vec3 m=vec3(p.x-sg*1.28,p.y,p.z+0.1);float d=smin(sdEll(m-vec3(0,0.24,0),vec3(0.24,0.23,0.24)),sdCyl(m-vec3(0,0.47,0),0.1,0.05)-0.01,0.09);
  r=put(r,d*0.9-uFx.x*0.004*cos(m.y*90.0),1.0);r=put(r,sdTorus(m-vec3(0,0.53,0),0.125,0.022),1.0);
  g=ring(m.xz,6.0);r=put(r,sdEll(vec3(g.x-0.11,m.y-0.62,g.y),vec3(0.035,0.12,0.055))*0.7,28.0);r=put(r,length(m-vec3(0,0.68,0))-0.13+uFx.x*0.008*noise(m*vec3(50.0,14.0,50.0)),12.0);
  r=put(r,sdTorus(m-vec3(0,0.3,0),0.232,0.02),13.0);
  r=diya(r,vec3(abs(p.x)-0.78,p.y,p.z-0.5),0.6,t+sg);
  return r;
}
vec3 glowAt(vec3 p,float t){float s=p.x<0.0?-1.0:1.0;vec2 h=rot(vec2(0.82,0.0),0.5-0.03*sin(t*0.8));return near((vec3(-0.1+h.x,0.78+h.y,0.0)-p)*0.9,vec3(s*0.78,0.23,0.7)-p);}
vec3 glowCol(vec3 p,float t){return vec3(1.0,0.56,0.18)*(0.72+0.07*sin(t*8.0));}
vec4 floorArt(vec2 p){p-=vec2(-0.1,0.0);float R=length(p);float a=atan(p.y,p.x);float e=R-0.85-0.14*abs(cos(a*6.0));float l=smoothstep(0.02,0.007,abs(e))+smoothstep(0.02,0.007,abs(R-0.62))+smoothstep(0.02,0.007,abs(R-1.12));vec3 c=mod(floor(a*12.0/PI),2.0)<0.5?uAccent:vec3(0.85,0.05,0.12);return vec4(mix(c,vec3(1.0,0.95,0.85),clamp(l,0.0,1.0)),max(clamp(l,0.0,1.0),smoothstep(0.02,0.0,e)*step(0.62,R)*0.75));}
#endif

#if SCENE==27
vec2 kandil(vec2 r,vec3 q,float s,float id){
  q/=s;float a=mod(atan(q.x,q.z)+PI/8.0,PI/4.0)-PI/8.0;float l=length(q.xz);float R=l*cos(a);float L=abs(l*sin(a));
  float b=max(R*0.8+abs(q.y)*0.6-0.32,R-0.32);
  r=put(r,b*0.9*s,id);
  r=put(r,(max(b-0.01,0.414*R-L-0.017))*0.7*s,1.0);
  if(uFx.x>0.02){float h=length(vec2(L,(abs(q.y)-0.13)*1.0))-0.035;r=put(r,max(b-0.007,abs(h)-0.007)*0.8*s,1.0);r=put(r,max(b-0.012,abs(q.y)-0.018)*0.8*s,1.0);}
  r=put(r,sdCyl(q-vec3(0,0.45,0),0.12,0.025)*s,1.0);r=put(r,sdCyl(q+vec3(0,0.45,0),0.12,0.025)*s,1.0);
  vec2 g=ring(q.xz,9.0);float w=0.02*sin(q.y*9.0+uTime*2.0);
  r=put(r,(length(vec2(g.x-0.095-w,g.y))-0.012-0.008*step(0.5,fract(q.y*9.0))+max(abs(q.y+0.66)-0.19,0.0))*0.8*s,fract(q.y*4.5)<0.5?3.0:13.0);
  return put(r,(length(q.xz)-0.008+max(-q.y+0.46,0.0))*s,1.0);
}
// The anar's sparks: dots running outward along a fan of rays.
vec4 spark(vec3 p,float t){
  float s=p.x<0.0?-1.0:1.0;vec2 q=vec2(p.x-s*1.24,p.y-0.2);float l=length(q);
  float k=clamp(floor(atan(q.x,max(q.y,0.01))/0.1+0.5),-5.0,5.0);float o=hash1(k*3.3+s)*0.13-t*(0.75+0.3*hash1(k+4.0));
  float far=0.62+0.3*hash1(k*1.7+s*2.0);float d=clamp((floor((l+o)/0.13)+0.5)*0.13-o,0.08,far);
  return vec4(s*1.24+sin(k*0.1)*d,0.2+cos(k*0.1)*d,0.3+0.05*sin(k*2.6),0.0085*(1.0-0.6*d/far));
}
vec2 map(vec3 p,float t){
  vec2 r=vec2(9.0,0.0);
  vec3 c=p-vec3(0.03*sin(t*0.8),0.93,-0.05);c.xz=rot(c.xz,t*0.25);r=kandil(r,c,0.98,6.0);
  float s=p.x<0.0?-1.0:1.0;vec3 b=p-vec3(s*0.8+0.02*sin(t+s),1.14,-0.5);b.xz=rot(b.xz,-t*0.3);r=kandil(r,b,0.52,s<0.0?14.9:14.36);
  vec3 a=p-vec3(s*1.24,0,0.3);float w=mix(0.15,0.045,clamp(a.y/0.24,0.0,1.0));
  r=put(r,max(length(a.xz)-w,abs(a.y-0.12)-0.12)*0.8,fract(a.y*12.0+atan(a.x,a.z)/PI)<0.5?1.0:(s<0.0?13.0:7.0));
  vec4 z=spark(p,t);r=put(r,(length(p-z.xyz)-z.w)*0.45,30.0);
  float k=clamp(floor(p.x/0.4+0.5),-1.0,1.0);r=diya(r,p-vec3(k*0.4,0,0.42+0.1*(1.0-abs(k))),0.56,t+k);
  r=put(r,marigold(vec3(abs(p.x)-0.74,p.y-0.08,p.z-0.62),0.46),16.0);
  return r;
}
vec3 glowAt(vec3 p,float t){
  vec3 c=vec3(0,0.93,-0.05)-p;float l=length(c);c*=max(l-0.26,0.03)/max(l,0.001);
  float k=clamp(floor(p.x/0.4+0.5),-1.0,1.0);
  return near(near(c,vec3(k*0.4,0.21,0.62+0.1*(1.0-abs(k)))-p),vec3((p.x<0.0?-1.0:1.0)*1.24,clamp(p.y,0.3,0.62),0.3)-p);
}
vec3 glowCol(vec3 p,float t){return abs(p.x)>0.92?vec3(1.0,0.6,0.2)*0.36:mix(uAccent,vec3(1.0,0.5,0.14),0.6)*0.42;}
vec4 floorArt(vec2 p){p-=vec2(0,0.35);float R=length(p);float a=atan(p.y,p.x);float e=R-0.92-0.13*abs(cos(a*6.0));float f=R-0.5-0.09*cos(a*12.0);vec3 c=e<0.0?vec3(0.05,0.55,0.5):uAccent;c=f<0.0?vec3(0.9,0.06,0.3):c;float l=smoothstep(0.02,0.007,abs(e))+smoothstep(0.02,0.007,abs(f))+smoothstep(0.018,0.006,abs(R-1.12));return vec4(mix(c,vec3(1.0,0.95,0.85),clamp(l,0.0,1.0)),max(smoothstep(0.02,0.0,e)*0.75,clamp(l,0.0,1.0)));}
#endif

#if SCENE==28
vec2 map(vec3 p,float t){
  vec2 r=vec2(9.0,0.0);
  float a=atan(p.x,p.z);float R=length(p.xz);
  float st=mix(0.24,0.045,smoothstep(0.0,0.1,p.y));st=mix(st,0.07,smoothstep(0.3,0.38,p.y)*smoothstep(0.5,0.42,p.y));
  r=put(r,max(R-st-uFx.x*0.005*cos(p.y*120.0),abs(p.y-0.26)-0.26)*0.6,1.0);
  vec3 b=p-vec3(0,0.62,0);float o=length(vec2(R,(b.y-0.14)*0.9))-0.3-uFx.x*0.01*cos(a*16.0);float i=length(vec2(R,(b.y-0.2)*0.9))-0.29;
  r=put(r,max(max(o,-i),b.y-0.17)*0.7,1.0);r=put(r,sdTorus(b-vec3(0,0.17,0),0.3,0.024),1.0);
  r=put(r,(sdEll(b-vec3(0,0.08,0),vec3(0.27,0.1,0.27))+0.05*(noise(p*22.0)-0.5))*0.6,noise(p*13.0+vec3(0,-t*0.4,0))>0.5?5.0:25.0);
  vec2 g=ring(p.xz,5.0);r=flame(r,vec3(g.x-0.13,b.y-0.22,g.y),0.8,t);
  float s=p.x<0.0?-1.0:1.0;vec3 d=vec3(abs(p.x)-1.0,p.y-0.38,p.z+0.12);d.xz=rot(d.xz,1.0);d.xy=rot(d.xy,0.12);
  r=drum(r,d,0.42,0.24,s<0.0?13.0:12.0);
  vec3 f=d-vec3(0.05,0.34,0);float pl=length(vec2(length(f.xz),(f.y-0.3)*0.42))-0.13-uFx.x*0.05*(noise(vec3(f.x*24.0,f.y*9.0,f.z*24.0))-0.3);r=put(r,max(pl,-f.y)*0.55,24.0);
  float k=clamp(floor((abs(p.x)-1.62)/0.13+0.5),-1.0,1.0);vec3 c=vec3(abs(p.x)-1.62-k*0.13,p.y,p.z+0.5+0.09*k);c.x-=0.14*c.y*c.y*(0.6+0.4*k)+0.02*sin(t+k)*c.y;
  r=put(r,sdCapsule(c,vec3(0),vec3(0,0.9,0),0.008)*0.8,28.0);r=put(r,(sdEll(c-vec3(0,1.02+0.06*k,0),vec3(0.04,0.22,0.04))-uFx.x*0.03*(noise(c*vec3(34.0,20.0,34.0))-0.4))*0.5,24.0);
  r=put(r,marigold(vec3(abs(p.x)-0.42,p.y-0.09,p.z-0.52),0.48),13.0);
  return r;
}
vec3 glowAt(vec3 p,float t){vec3 a=vec3(0,0.9,0.02)-p;vec3 e=vec3(0.1*sin(t*0.9)+0.12*sin(p.y*5.0-t),0,0);e.y=clamp(p.y,0.9,1.4)-p.y;e.x-=p.x;e.z=-p.z;return near(a,e*1.7);}
vec3 glowCol(vec3 p,float t){return vec3(1.0,0.45,0.12)*(0.75+0.09*sin(t*8.0));}
vec4 floorArt(vec2 p){
  float R=length(p);float a=atan(p.y,p.x);float e=R-0.95-0.16*abs(sin(a*5.0));float v=abs(R-0.72-0.05*sin(a*20.0));
  float l=smoothstep(0.03,0.014,abs(e))+smoothstep(0.024,0.01,v)+smoothstep(0.02,0.007,abs(R-0.5))+smoothstep(0.045,0.03,length(vec2(R-1.2,(mod(a,PI/10.0)-PI/20.0)*R)));
  return vec4(vec3(1.0,0.97,0.93),clamp(l,0.0,1.0)*0.9);
}
#endif

#if SCENE==29
vec2 map(vec3 p,float t){
  vec2 r=vec2(9.0,0.0);
  vec3 m=p-vec3(0.42,1.08,-1.0);r=put(r,length(m)-0.37+0.006*noise(m*7.0),31.0);
  vec3 s=p-vec3(0.0,0.77,0.12);s.xz=rot(s.xz,-0.16+0.05*sin(t*0.7));float R=length(s.xy);float a=atan(s.y,s.x);
  r=put(r,length(vec2(max(abs(R-0.52)-0.008,0.0),max(abs(s.z)-0.045,0.0)))-0.016,1.0);
  if(uFx.x>0.02){vec2 g=ring(s.xy,30.0);r=put(r,length(vec3(g.x-0.52,g.y,abs(s.z)-0.06))-0.018,13.0);g=ring(s.xy,15.0);r=put(r,length(vec3(g.x-0.565,g.y,s.z))-0.028,1.0);}
  vec2 w=abs(mod(s.xy,0.074)-0.037);float net=max(length(vec2(min(w.x,w.y),s.z))-0.0045,R-0.52);r=put(r,net*0.8,1.0);
  r=put(r,sdCapsule(vec3(abs(s.x),s.y,s.z),vec3(0.16,-0.5,0),vec3(0.24,-0.75,0.06),0.022),1.0);r=put(r,sdBox(p-vec3(0,0.03,0.14),vec3(0.42,0.03,0.15),0.015),12.0);
  vec3 k=p-vec3(1.12,0,0.2);float kd=smin(sdEll(k-vec3(0,0.25,0),vec3(0.27,0.25,0.27)),sdCyl(k-vec3(0,0.54,0),0.12,0.06)-0.01,0.1);
  kd=smin(kd,sdCapsule(k,vec3(-0.2,0.3,0.05),vec3(-0.42,0.52,0.1),0.035),0.05);r=put(r,kd*0.85,11.0);
  r=put(r,sdTorus(k-vec3(0,0.6,0),0.14,0.026),1.0);r=put(r,max(sdEll(k-vec3(0,0.62,0),vec3(0.16,0.07,0.16)),0.6-k.y)*0.8,13.0);
  float ka=atan(k.x,k.z);if(uFx.x>0.02){vec2 g=ring(k.xz,18.0);r=put(r,length(vec3(g.x-0.272,k.y-0.27,g.y))-0.018,24.0);float z=abs(mod(ka*7.0/PI,1.0)-0.5);r=put(r,(length(vec2(length(k.xz)-0.262,k.y-0.33-z*0.1))-0.011)*0.6,1.0);}
  r=put(r,sdTorus(k-vec3(0,0.47,0),0.135,0.018),13.0);
  vec3 q=p-vec3(-1.1,0.07,0.22);r=put(r,sdCyl(q,0.4,0.014)-0.01,1.0);r=put(r,sdTorus(q-vec3(0,0.03,0),0.4,0.024)+uFx.x*0.006*cos(atan(q.x,q.z)*36.0),1.0);
  r=diya(r,q-vec3(-0.02,0.02,-0.06),0.72,t);r=put(r,length(vec3(abs(q.x)-0.23,q.y-0.06,q.z-0.19))-0.062,q.x<0.0?35.0:13.0);
  r=put(r,marigold(vec3(abs(p.x)-0.6,p.y-0.08,p.z-0.6),0.44),16.0);
  return r;
}
vec3 glowAt(vec3 p,float t){vec3 m=vec3(0.42,1.08,-0.8)-p;float l=length(m);return near(m*max(l-0.36,0.1)/max(l,0.001),vec3(-1.12,0.37,0.4)-p);}
vec3 glowCol(vec3 p,float t){return p.x<-0.62?vec3(1.0,0.52,0.16)*(0.75+0.07*sin(t*9.0)):vec3(0.85,0.88,1.0)*0.3;}
vec4 floorArt(vec2 p){float R=length(p-vec2(0,0.1));float a=atan(p.y-0.1,p.x);float e=R-0.86-0.11*abs(cos(a*9.0));float l=smoothstep(0.02,0.007,abs(e))+smoothstep(0.02,0.007,abs(R-1.08));return vec4(mix(vec3(0.75,0.03,0.08),vec3(1.0,0.95,0.85),clamp(l,0.0,1.0)),max(clamp(l,0.0,1.0),smoothstep(0.02,0.0,e)*0.6));}
#endif

#if SCENE==30
#define WATER
vec2 map(vec3 p,float t){
  vec2 r=vec2(9.0,0.0);
  r=put(r,length(p-vec3(0,0.62,-1.9))-0.55,37.0);
  float s=p.x<0.0?-1.0:1.0;vec3 c=p-vec3(0,0,0.05);vec3 e=vec3(abs(c.x),c.y,c.z);
  r=cane(r,e,vec3(0.56,0.08,0.18),vec3(0.05,1.06,0.02),0.026);r=cane(r,vec3(c.x,c.y,c.z),vec3(0.0,0.08,-0.4),vec3(0.0,1.08,-0.05),0.026);
  r=put(r,sdTorus(c-vec3(0,0.98,0),0.075,0.03),13.0);
  r=put(r,sdBox(p-vec3(0,0.03,0.05),vec3(0.85,0.045,0.52),0.02),18.0);r=put(r,sdBox(p-vec3(0,-0.02,0.12),vec3(1.05,0.04,0.66),0.02),18.0);
  float R=length(c.xz);vec2 g=ring(c.xz-vec2(0,0.05),7.0);r=diya(r,vec3(-g.y,c.y-0.075,g.x-0.27),0.36,t);
  float a=atan(c.x,c.z);vec3 k=c-vec3(0,0.075,0.05);r=put(r,smin(sdEll(k-vec3(0,0.13,0),vec3(0.13,0.12,0.13)),sdCyl(k-vec3(0,0.26,0),0.06,0.03),0.05)*0.9,11.0);r=put(r,length(k-vec3(0,0.37,0))-0.085,16.0);
  vec3 b=p-vec3(s*1.3,0.0,0.42);b.xz=rot(b.xz,-0.3*s);b.y-=0.03+0.008*sin(t*1.4+s);
  float w=sdBox(b-vec3(0,0.09,0),vec3(0.36,0.09,0.24),0.06);w=max(w,-sdBox(b-vec3(0,0.14,0.05),vec3(0.31,0.1,0.22),0.05));
  float weave=uFx.x*0.007*sin(b.x*90.0)*sin(b.y*90.0+b.z*90.0);r=put(r,(w+weave)*0.8,21.0);r=put(r,length(vec2(b.z+0.23,b.y-0.2))-0.024+max(abs(b.x)-0.36,0.0),15.0);
  float n=clamp(floor(b.x/0.06+0.5),-2.0,2.0);vec3 f=vec3(b.x-n*0.06,b.y-0.17-1.6*b.z*b.z,b.z);r=put(r,sdCapsule(f,vec3(0,0,-0.14),vec3(0,0,0.14),0.036)*0.75,33.0);
  vec3 o=vec3(abs(b.x)-0.21,b.y-0.2,b.z-0.02);r=put(r,length(o)-0.075,b.x<0.0?13.0:16.0);r=put(r,length(b-vec3(0.0,0.31,-0.06))-0.085+uFx.x*0.008*noise(b*vec3(50.0,14.0,50.0)),12.0);
  return r;
}
vec3 glowAt(vec3 p,float t){vec3 u=vec3(0,0.62,-1.6)-p;float l=length(u);vec2 q=p.xz-vec2(0,0.1);float a=2.0*PI/7.0;float k=floor(atan(q.y,q.x)/a+0.5)*a;return near(u*max(l-0.6,0.15)/max(l,0.001)*1.1,vec3(cos(k)*0.38,0.21,0.1+sin(k)*0.38)-p);}
vec3 glowCol(vec3 p,float t){return p.z<-0.7?vec3(1.0,0.36,0.08)*0.75:vec3(1.0,0.5,0.16)*(0.55+0.05*sin(t*9.0));}
vec4 floorArt(vec2 p){float w=0.14+0.05*sin(p.y*9.0+uTime);float g=exp(-p.x*p.x/(w*3.0+0.12*max(p.y+1.0,0.0)));return vec4(vec3(1.0,0.42,0.1),g*0.42*(0.55+0.45*sin(p.y*30.0+sin(p.x*9.0)*2.0-uTime*1.5)));}
#endif

#if SCENE==31
#define WATER
vec2 dome(vec2 r,vec3 q,float s){
  q/=s;float a=atan(q.x,q.z);float R=length(q.xz);
  r=put(r,(smin(sdEll(q-vec3(0,0.13,0),vec3(0.21,0.18,0.21))+uFx.x*0.008*cos(a*16.0),length(vec2(R,max(abs(q.y-0.32)-0.05,0.0)))-0.02,0.08))*0.7*s,1.0);
  r=put(r,sdCyl(q-vec3(0,-0.02,0),0.17,0.035)*s,1.0);return put(r,length(q-vec3(0,0.4,0))-0.022,1.0);
}
vec2 map(vec3 p,float t){
  vec2 r=vec2(9.0,0.0);
  vec3 b=p-vec3(0,0,-0.2);b.xz=rot(b.xz,0.22);vec3 e=vec3(abs(b.x),b.y,abs(b.z));
  r=put(r,sdBox(b-vec3(0,0.03,0),vec3(0.86,0.05,0.7),0.01),24.0);
  float w=sdBox(b-vec3(0,0.26,0),vec3(0.56,0.18,0.46),0.006);
  float mx=b.x-clamp(floor(b.x/0.28+0.5),-1.0,1.0)*0.28;float mz=b.z-clamp(floor(b.z/0.3+0.5),-1.0,1.0)*0.3;
  float dx=length(vec2(mx,max(b.y-0.27,0.0)*0.9))-0.085;float dz=length(vec2(mz,max(b.y-0.27,0.0)*0.9))-0.085;
  w=max(w,-max(dx,0.4-e.z));w=max(w,-max(dz,0.5-e.x));w=max(w,-9.0);r=put(r,w,24.0);
  r=put(r,sdBox(b-vec3(0,0.25,0),vec3(0.49,0.16,0.39),0.0),30.0);
  if(uFx.x>0.02){r=put(r,max(max(abs(dx)-0.012,abs(e.z-0.465)-0.008),abs(b.y-0.25)-0.14),1.0);}
  r=put(r,sdBox(b-vec3(0,0.455,0),vec3(0.61,0.018,0.51),0.006),1.0);
  float u=sdBox(b-vec3(0,0.58,0),vec3(0.5,0.12,0.4),0.006);float wx=max(abs(mod(b.x+0.0833,0.1667)-0.0833)-0.045,abs(b.y-0.57)-0.065);float wz=max(abs(mod(b.z+0.0667,0.1333)-0.0667)-0.04,abs(b.y-0.57)-0.065);
  u=max(u,-max(max(wx,0.385-e.z),e.x-0.46));u=max(u,-max(max(wz,0.485-e.x),e.z-0.36));r=put(r,u,1.0);r=put(r,sdBox(b-vec3(0,0.57,0),vec3(0.475,0.09,0.375),0.0),30.0);
  r=put(r,sdBox(b-vec3(0,0.71,0),vec3(0.55,0.016,0.45),0.006),1.0);
  float mr=mod(b.x,0.09)-0.045;if(uFx.x>0.02)r=put(r,length(vec3(mr,b.y-0.74,e.z-0.43))-0.026+max(e.x-0.5,0.0),1.0);
  r=put(r,sdBox(b-vec3(0,0.79,0),vec3(0.24,0.07,0.2),0.006),1.0);
  r=dome(r,b-vec3(0,0.9,0),1.15);r=dome(r,vec3(e.x-0.43,b.y-0.78,e.z-0.34),0.42);
  r=put(r,sdBox(p-vec3(0.06,0.03,1.0),vec3(0.17,0.045,0.7),0.008),24.0);
  float s=p.x<0.06?-1.0:1.0;float k=clamp(floor((p.z-0.5)/0.32+0.5),0.0,3.0);vec3 l=p-vec3(0.06+s*0.15,0.07,0.5+k*0.32);r=put(r,sdCapsule(l,vec3(0),vec3(0,0.1,0),0.01),1.0);r=put(r,length(l-vec3(0,0.13,0))-0.028,30.0);
  float j=clamp(floor(abs(p.x)/0.42+0.5),2.0,5.0);vec3 f=p-vec3((p.x<0.0?-1.0:1.0)*j*0.42,0.02+0.008*sin(t*1.3+j),0.55+0.25*sin(j*2.7));r=diya(r,f,0.36,t+j);
  return r;
}
vec3 glowAt(vec3 p,float t){float s=p.x<0.0?-1.0:1.0;float j=clamp(floor(abs(p.x)/0.42+0.5),2.0,5.0);return near(vec3(s*j*0.42,0.16,0.67+0.25*sin(j*2.7))-p,(vec3(clamp(p.x,-0.45,0.45),clamp(p.y,0.2,0.62),0.3)-p)*1.25);}
vec3 glowCol(vec3 p,float t){return vec3(1.0,0.58,0.2)*(abs(p.x)<0.63?0.26:0.5);}
vec4 floorArt(vec2 p){return vec4(0);}
#endif

#if SCENE==32
vec3 dam(vec3 p,float t){p-=vec3(0.36,0.66,0.1);p.xy=rot(p.xy,0.5+0.1*sin(t*1.5));return p;}
vec2 map(vec3 p,float t){
  vec2 r=vec2(9.0,0.0);
  vec3 q=p-vec3(-0.12,0,-0.05);
  r=put(r,max(length(q.xz)-0.028-uFx.x*0.006*cos(q.y*60.0)*step(q.y,0.8),abs(q.y-0.55)-0.55)*0.8,1.0);
  r=put(r,sdEll(q-vec3(0,0.86,0),vec3(0.07,0.06,0.07))*0.9,1.0);r=put(r,sdTorus(q-vec3(0,0.79,0),0.045,0.018),1.0);r=put(r,sdTorus(q-vec3(0,0.94,0),0.045,0.018),1.0);
  float ax=abs(q.x);float y=q.y-0.98;
  float bl=max(ax-0.052*smoothstep(0.46,0.12,y)*smoothstep(-0.06,0.1,y)-0.004,abs(y-0.2)-0.26);r=put(r,max(bl,abs(q.z)-0.02+0.25*max(ax-0.01,0.0))*0.6,1.0);
  float u=y+0.02;float cx=0.23+0.05*sin(clamp(u*6.0,0.0,3.0));float pr=abs(ax-0.225*sqrt(clamp(u*6.0+0.05,0.0,1.0))-0.05*sin(clamp((u-0.12)*9.0,0.0,3.1)))-0.034*smoothstep(0.38,0.1,u)-0.003;
  r=put(r,max(max(pr,abs(u-0.18)-0.2),abs(q.z)-0.017)*0.5,1.0);
  r=put(r,sdTorus((q-vec3(0,1.02,0)).xzy*vec3(1,1,1.9),0.2,0.02)*0.45+max(q.y-1.02,0.0),1.0);
  vec3 d=dam(p,t);float R=length(d.yz);float x=abs(d.x);
  r=put(r,max(R-0.05-0.62*x,x-0.17)*0.75,12.0);r=put(r,max(R-0.155,abs(x-0.175)-0.008),24.0);r=put(r,length(vec2(R-0.15,x-0.168))-0.018,1.0);r=put(r,length(vec2(R-0.05,x))-0.018,13.0);
  if(uFx.x>0.02){vec2 g=ring(d.yz,9.0);r=put(r,(length(vec2(g.x-0.055-0.6*x,g.y))-0.006)*0.7+max(x-0.165,0.0),24.0);}
  vec3 k=d-vec3(0,-0.05,0);r=put(r,sdCapsule(k,vec3(0,0,0),vec3(-0.12*sin(t*5.0),-0.17,0.05),0.005),13.0);r=put(r,length(k-vec3(-0.12*sin(t*5.0),-0.18,0.05))-0.022,1.0);
  r=put(r,sdCapsule(p,vec3(-0.12,0.8,-0.02),vec3(0.36,0.68,0.1),0.008),13.0);
  vec3 m=p-vec3(1.05,1.06,-0.8);r=put(r,max(max(length(m.xy)-0.27,-(length(m.xy-vec2(0.13,0.1))-0.235)),abs(m.z)-0.03)*0.9-0.004,31.0);
  float w=0.06*noise(q*3.0);r=put(r,(length(q*vec3(1,1.7,1)-vec3(0,0,0))-0.42-0.14*(fbm(q*4.0)-0.5)*max(uFx.x,0.3))*0.5,38.0);
  float s=p.x<0.0?-1.0:1.0;r=diya(r,vec3(abs(p.x)-0.92,p.y,p.z-0.28),0.8,t+s);
  float n=clamp(floor((abs(p.x)-0.52)/0.3+0.5),0.0,3.0);vec3 v=vec3(abs(p.x)-0.52-n*0.3,p.y-0.03,p.z-0.74+0.05*n);v.xz=rot(v.xz,n*1.7+s);v.y-=0.02*abs(v.x);
  float lf=sdEll(v-vec3(0,0,0.06),vec3(0.035,0.008,0.075));vec3 v2=v;v2.xz=rot(vec2(abs(v.x),v.z),0.9);lf=min(lf,sdEll(v2-vec3(0,0,0.06),vec3(0.03,0.008,0.065)));r=put(r,lf*0.6,28.0);
  r=put(r,sdCyl(vec3(p.x+1.4,p.y-0.02,p.z+0.15),0.2,0.02),1.0);float al=smin(sdEll(p-vec3(-1.4,0.2,-0.15),vec3(0.19,0.17,0.19)),sdCyl(p-vec3(-1.4,0.4,-0.15),0.075,0.05),0.09);r=put(r,al*0.9,1.0);r=put(r,sdTorus(p-vec3(-1.4,0.46,-0.15),0.1,0.02),1.0);
  return r;
}
vec3 glowAt(vec3 p,float t){float s=p.x<0.0?-1.0:1.0;vec3 m=vec3(0.98,1.0,-0.6)-p;return near(vec3(s*0.92,0.3,0.55)-p,m*1.1);}
vec3 glowCol(vec3 p,float t){return p.y>0.75?vec3(0.75,0.85,1.0)*0.4:vec3(1.0,0.54,0.18)*(0.75+0.07*sin(t*9.0));}
vec4 floorArt(vec2 p){float R=length(p-vec2(-0.12,-0.05));float a=atan(p.y+0.05,p.x+0.12);float l=0.0;l=smoothstep(0.02,0.007,abs(R-0.85))+smoothstep(0.02,0.007,abs(R-0.95-0.03*cos(a*20.0)))+smoothstep(0.03,0.018,length(vec2(R-0.74,(mod(a,PI/12.0)-PI/24.0)*R)));return vec4(uAccent,clamp(l,0.0,1.0)*0.8);}
#endif

#if SCENE==33
// A temple spire with its saffron flag flying, tall flags at the sides, lotuses and diyas.
vec2 pennant(vec2 r,vec3 p,float len,float h,float t){
  float x=clamp(p.x/len,0.0,1.0);vec3 q=vec3(p.x,p.y+0.05*x+0.03*sin(p.x*8.0-t*3.2)*x,p.z-0.07*sin(p.x*9.0-t*3.6)*x);
  float e=abs(q.y)-h*(1.0-x);float d=max(max(e,max(-q.x,q.x-len)),abs(q.z)-0.007)*0.5;
  return put(r,d,e>-0.018?15.0:26.0);
}
vec2 spire(vec2 r,vec3 q,float s){
  q/=s;vec3 e=abs(q);float y=clamp(q.y,0.0,0.74);float u=y/0.74;
  float R=0.27*(1.0-0.74*pow(u,1.9))+uFx.x*0.007*cos(y*76.0);
  float d=min(max(e.x-R,e.z-R*0.62),max(e.x-R*0.62,e.z-R));d=min(d,max(e.x,e.z)-R*0.86);
  r=put(r,max(d*0.75,abs(q.y-0.37)-0.37)*0.8*s,24.0);
  float a=atan(q.x,q.z);r=put(r,(sdEll(q-vec3(0,0.785,0),vec3(0.115,0.05,0.115))+uFx.x*0.008*cos(a*16.0))*0.7*s,1.0);
  r=put(r,sdEll(q-vec3(0,0.87,0),vec3(0.05,0.055,0.05))*0.8*s,1.0);r=put(r,length(q-vec3(0,0.935,0))*s-0.018*s,1.0);
  if(uFx.x>0.02)r=put(r,max(max(e.x-0.045,abs(q.y-0.3)-0.3),abs(e.z-R)-0.012)*0.7*s,1.0);
  return r;
}
vec2 lotus(vec2 r,vec3 p,float s){
  p/=s;float a=atan(p.x,p.z);
  for(int i=ZERO;i<2;i++){float f=float(i);float n=8.0-2.0*f;vec2 g=ring(rot(p.xz,0.35*f),n);vec2 k=vec2(g.x-0.13+0.06*f,p.y-0.09-0.05*f);k=rot(k,0.95-0.55*f);
    r=put(r,sdEll(vec3(k.x+0.7*k.y*k.y,k.y,g.y),vec3(0.035,0.135-0.015*f,0.062))*0.5*s,40.0);}
  r=put(r,sdEll(p-vec3(0,0.13,0),vec3(0.05,0.045,0.05))*0.8*s,33.0);return put(r,(sdCyl(p-vec3(0,0.012,0),0.2,0.012)-0.006)*s,28.0);
}
vec2 map(vec3 p,float t){
  vec2 r=vec2(9.0,0.0);
  vec3 b=p-vec3(0,0,-0.35);b.xz=rot(b.xz,0.2);vec3 e=vec3(abs(b.x),b.y,abs(b.z));
  r=put(r,sdBox(b-vec3(0,0.03,0),vec3(0.86,0.035,0.62),0.008),24.0);r=put(r,sdBox(b-vec3(0,0.09,0),vec3(0.76,0.03,0.53),0.008),18.0);
  float w=sdBox(b-vec3(0,0.3,0),vec3(0.62,0.18,0.4),0.006);float ax=b.x-clamp(floor(b.x/0.4+0.5),-1.0,1.0)*0.4;
  float o=length(vec2(ax,max(b.y-0.3,0.0)*0.85))-0.115;w=max(w,-max(o,0.28-b.z));r=put(r,w,24.0);
  r=put(r,sdBox(b-vec3(0,0.28,0),vec3(0.57,0.16,0.27),0.0),30.0);
  if(uFx.x>0.02)r=put(r,max(max(abs(o)-0.013,abs(b.z-0.402)-0.01),0.12-b.y),1.0);
  r=put(r,sdBox(b-vec3(0,0.5,0),vec3(0.68,0.022,0.46),0.006),1.0);
  r=spire(r,b-vec3(0,0.52,0),0.95);r=spire(r,vec3(e.x-0.47,b.y-0.52,b.z),0.5);
  r=put(r,sdCapsule(b,vec3(0.06,1.2,0),vec3(0.06,1.66,0),0.01),1.0);r=pennant(r,b-vec3(0.065,1.54,0),0.52,0.115,t);
  float s=p.x<0.0?-1.0:1.0;vec3 m=vec3(abs(p.x)-1.42,p.y,p.z+0.25);
  r=put(r,sdCapsule(m,vec3(0,0,0),vec3(0,1.36,0),0.018),1.0);r=put(r,length(m-vec3(0,1.39,0))-0.035,1.0);r=put(r,sdCyl(m-vec3(0,0.04,0),0.11,0.04)-0.008,18.0);
  vec3 g=vec3(p.x-s*1.42,p.y-1.17,p.z+0.25);r=pennant(r,g,0.44,0.15,t+s*1.7);
  r=lotus(r,vec3(abs(p.x)-0.42,p.y,p.z-0.72),0.95);r=diya(r,vec3(abs(p.x)-0.98,p.y,p.z-0.42),0.62,t+s);
  float n=clamp(floor(p.x/0.13+0.5),-5.0,5.0);r=put(r,marigold(vec3(p.x-n*0.13,p.y-0.455+0.05*(1.0-cos(n*2.0*PI/3.0+0.0)),p.z-0.13+0.2*p.x),0.27),mod(n+20.0,2.0)<0.5?16.0:33.0);
  return r;
}
vec3 glowAt(vec3 p,float t){float s=p.x<0.0?-1.0:1.0;vec3 l=vec3(0,0.98,-1.7)-p;float k=length(l);return near(near(vec3(s*0.98,0.24,0.63)-p,l*max(k-0.42,0.12)/max(k,0.001)*1.15),(vec3(clamp(p.x,-0.45,0.45),0.27,-0.02)-p)*1.3);}
vec3 glowCol(vec3 p,float t){return p.z<-0.9?vec3(1.0,0.5,0.1)*0.8:vec3(1.0,0.58,0.2)*(0.52+0.05*sin(t*9.0));}
vec4 floorArt(vec2 p){p-=vec2(0,0.5);float R=length(p*vec2(0.8,1.0));float a=atan(p.y,p.x*0.8);float e=R-0.78-0.12*abs(cos(a*6.0));float f=R-0.44-0.08*cos(a*8.0);float l=smoothstep(0.022,0.008,abs(e))+smoothstep(0.02,0.007,abs(f))+smoothstep(0.02,0.007,abs(R-1.02));vec3 c=f<0.0?vec3(0.95,0.25,0.02):uAccent;return vec4(mix(c,vec3(1.0,0.95,0.85),clamp(l,0.0,1.0)),max(clamp(l,0.0,1.0),smoothstep(0.02,0.0,e)*0.72));}
#endif
`;
