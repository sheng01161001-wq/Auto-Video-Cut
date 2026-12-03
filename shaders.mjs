// 顯示卡畫面程式：取景、轉場（FT）、濾鏡／粒子／調色（FP）
export const VS = `#version 300 es
in vec2 a;uniform vec2 uC,uS,uRes,uTilt;uniform float uR;uniform vec4 uUV;out vec2 v;
void main(){vec2 p=a*uS;float c=cos(uR),s=sin(uR);p=vec2(p.x*c-p.y*s,p.x*s+p.y*c);
 float z=p.x*sin(uTilt.x)+p.y*sin(uTilt.y);p*=vec2(cos(uTilt.x),cos(uTilt.y));float w=1.+z/(max(uRes.x,uRes.y)*.9);p=p/w+uC;
 gl_Position=vec4((p.x/uRes.x*2.-1.)*w,(1.-p.y/uRes.y*2.)*w,0.,w);v=uUV.xy+(a+.5)*uUV.zw;}`;
export const FS = `#version 300 es
precision highp float;in vec2 v;out vec4 o;uniform sampler2D uT;uniform int uM;uniform vec3 uCol;uniform float uLod;uniform vec2 uPx;
void main(){
 if(uM==1){o=vec4(uCol,1.);return;}
 if(uM==2){vec3 s=vec3(0.);float w=0.;for(int i=-2;i<=2;i++)for(int j=-2;j<=2;j++){float k=exp(-float(i*i+j*j)*.22);s+=k*textureLod(uT,v+vec2(i,j)*uPx,uLod).rgb;w+=k;}o=vec4(s/w*.58,1.);return;}
 o=vec4(texture(uT,v,-.4).rgb,1.);}`;
export const VP = `#version 300 es
in vec2 a;out vec2 v;void main(){v=a+.5;gl_Position=vec4(a*2.,0.,1.);}`;
const LIB = `float h1(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y);}
mat2 rot(float a){float c=cos(a),s=sin(a);return mat2(c,-s,s,c);}
float heart(vec2 p){p.x=abs(p.x);p.y+=.55;if(p.y+p.x>1.)return length(p-vec2(.25,.75))-.35355;vec2 q=p-vec2(0.,1.),r=p-.5*max(p.x+p.y,0.);return sqrt(min(dot(q,q),dot(r,r)))*sign(p.x-p.y);}
float star(vec2 p){float a=atan(p.x,p.y),r=length(p);float k=6.28318/5.;a=abs(mod(a+k*.5,k)-k*.5);return r*cos(a)-.38+r*sin(a)*.9-.12*step(1.,0.);}
`;
export const FT = `#version 300 es
precision highp float;in vec2 v;out vec4 o;uniform sampler2D uA,uB;uniform int uT;uniform float uP,uRnd,uAR;uniform vec2 uDir;
${LIB}
vec3 A(vec2 u){return texture(uA,u).rgb;}vec3 B(vec2 u){return texture(uB,u).rgb;}
float ez(float p){return p<.5?4.*p*p*p:1.-pow(-2.*p+2.,3.)/2.;}
vec3 tr(vec2 u){
 float p=uP,e=ez(p),bell=sin(3.14159*p);vec2 ar=vec2(uAR,1.);
 if(uT==1)return mix(A(u),B(u),smoothstep(0.,1.,p));
 if(uT==2||uT==12){vec2 d=uT==12?vec2(0.,1.):uDir;float mul=uT==12?2.:1.;vec3 s=vec3(0.);float bl=bell*.22;
  for(int i=0;i<12;i++){vec2 q=u+d*(e*mul+bl*(float(i)/11.-.5));float k=dot(q-.5,d)+.5;s+=k<1.?A(q):B(q-d*mul);}return s/12.;}
 if(uT==3){vec3 s=vec3(0.);for(int i=0;i<12;i++){float k=1.-bell*.22*float(i)/11.;vec2 c=(u-.5)*k;if(e<.5)s+=A(c/(1.+e*2.4)+.5);else s+=B(c/(.45+(e-.5)*1.1)+.5);}return s/12.;}
 if(uT==4){vec3 s=vec3(0.);float dr=uDir.x+uDir.y;for(int i=0;i<14;i++){float an=(e<.5?e*2.2:(e-1.)*2.2)*dr+bell*.35*(float(i)/13.-.5);float z=1.-bell*.35;vec2 c=(u-.5)*ar*z;c=vec2(c.x*cos(an)-c.y*sin(an),c.x*sin(an)+c.y*cos(an))/ar+.5;s+=e<.5?A(c):B(c);}return s/14.;}
 if(uT==5)return (p<.5?A((u-.5)/(1.+p*.16)+.5):B((u-.5)/(1.+(1.-p)*.16)+.5))+vec3(1.)*pow(bell,2.5)*.85;
 if(uT==6)return p<.5?A(u)*(1.-smoothstep(0.,1.,p*2.)):B(u)*smoothstep(0.,1.,p*2.-1.);
 if(uT==7){float ti=floor(p*9.);float r=h1(vec2(floor(u.y*(8.+ti*3.)),ti+uRnd*9.));float off=(r-.5)*.35*bell*step(.45,r);vec2 q=u+vec2(off,0.);bool b=p+(r-.5)*.5>.5;float k=bell*.03;
  return b?vec3(B(q+vec2(k,0)).r,B(q).g,B(q-vec2(k,0)).b):vec3(A(q+vec2(k,0)).r,A(q).g,A(q-vec2(k,0)).b);}
 if(uT==8){vec3 c=mix(A(u),B(u),smoothstep(.25,.75,p));vec2 ct=vec2(mix(-.3,1.3,p),.5+.3*(uRnd-.5));vec2 q=(u-ct)*vec2(uAR,.6);float g=exp(-dot(q,q)*3.);return 1.-(1.-c)*(1.-vec3(1.,.55,.2)*g*bell*1.25);}
 if(uT==9){float d=length((u-.5)*ar),R=e*(length(ar)*.5+.1);float m=smoothstep(R,R-.012,d);vec3 c=mix(A((u-.5)/(1.+e*.12)+.5),B((u-.5)*(1.15-.15*e)+.5),m);return mix(c,vec3(1.),smoothstep(.03,.0,abs(d-R))*(1.-e)*.9*step(.01,e));}
 if(uT==10){vec3 s=vec3(0.);for(int i=0;i<20;i++){float an=float(i)*2.39996,r=sqrt(float(i)/20.)*bell*.05;vec2 q=u+vec2(cos(an)/uAR*min(uAR,1.),sin(an)*min(uAR,1.))*r;s+=mix(A(q),B(q),smoothstep(.2,.8,p));}return s/20.;}
 if(uT==11){vec2 q=u+uDir*e;float k=dot(q-.5,uDir)+.5;return k<1.?A(q):B(q-uDir);}
 if(uT==13){bool vt=abs(uDir.y)>.5;float c=vt?u.y:u.x;float s=c<.5?-1.:1.;vec2 ax=vt?vec2(0,1):vec2(1,0);float op=e*.5;if(abs(c-.5)<op)return B((u-.5)*(1.12-.12*e)+.5);return A(u-ax*s*op);}
 if(uT==14){float n=ns(u*ar*5.+uRnd*20.)*.65+ns(u*ar*14.)*.35;float m=smoothstep(p*1.3-.21,p*1.3-.09,n);vec3 c=mix(B(u),A(u),m);return c+vec3(1.,.75,.9)*smoothstep(.12,0.,abs(n-(p*1.3-.15)))*.5*bell;}
 if(uT==15){bool vt=uAR<1.;float id=floor((vt?u.y:u.x)*7.);float q=ez(clamp(p*1.7-id/7.*.7,0.,1.));float s=mod(id,2.)<1.?1.:-1.;vec2 ax=vt?vec2(1,0):vec2(0,1);vec2 w=u+ax*s*q;float k=dot(w-.5,ax*s)+.5;return k<1.?A(w):B(w-ax*s);}
 if(uT==16){vec2 d=uDir;bool vt=abs(d.y)>.5;float s=vt?d.y:d.x,x=vt?u.y:u.x,y=vt?u.x:u.y;if(s<0.)x=1.-x;float seam=1.-e;float sh;vec2 q;bool b=x>seam;float w=b?e:1.-e;float lx=b?(x-seam)/max(e,.001):x/max(seam,.001);float per=1.+(b?(1.-lx):lx)*0.+ (b?lx:1.-lx)*(1.-w)*.35;float ly=(y-.5)*per+.5;sh=mix(.35,1.,w);if(ly<0.||ly>1.)return vec3(0.02);if(s<0.)lx=1.-lx;q=vt?vec2(ly,lx):vec2(lx,ly);return (b?B(q):A(q))*sh;}
 if(uT==17){float an=e*3.14159;bool b=an>1.5708;float c=abs(cos(an));vec2 q=u-.5;float per=1.+q.x*sin(an)*.6*(b?-1.:1.);q.x/=max(c,.001);q.y*=per;if(abs(q.x)>.5||abs(q.y)>.5)return vec3(.03)+.0*q.x;return (b?B(q+.5):A(q+.5))*mix(.45,1.,c);}
 if(uT==18||uT==19){vec2 q=(u-.5)*ar;float R=max(.0001,pow(e,1.4)*(length(ar)*1.9));float d=uT==18?heart(q/R+vec2(0.,.0)):star(rot(e*1.2)*q/R);float m=smoothstep(.012/R,-.012/R,d);vec3 c=mix(A((u-.5)/(1.+e*.1)+.5),B((u-.5)*(1.12-.12*e)+.5),m);vec3 ed=uT==18?vec3(1.,.45,.6):vec3(1.,.9,.4);return mix(c,ed,smoothstep(.05,0.,abs(d)*min(R,1.))*(1.-e)*step(.01,e));}
 if(uT==20){vec2 q=(u-.5)*ar;float d=length(q);vec2 off=q/max(d,.001)*sin(d*38.-p*22.)*.028*bell;return mix(A(u+off),B(u+off),smoothstep(.2,.8,p));}
 if(uT==21){float n=mix(220.,10.,pow(bell,.6));vec2 g=vec2(n*uAR,n);vec2 q=(floor(u*g)+.5)/g;return p<.5?A(q):B(q);}
 if(uT==22){float a=atan(u.x-.5,u.y-.5)/6.28318+.5;float m=smoothstep(e*1.02-.01,e*1.02,a);return mix(B(u),A(u),m);}
 if(uT==23){float d=dot(u-.5,normalize(vec2(uDir.x+uDir.y,.7)))+.5;float w=e*1.7-.35;float m=smoothstep(w-.004,w+.004,d);vec3 c=mix(B(u),A(u),m);return mix(c,vec3(1.),smoothstep(.02,0.,abs(d-w+.03))*bell);}
 if(uT==24){vec2 q=(u-.5)*ar;float d=length(q);float an=bell*7.*max(0.,.75-d)*(uDir.x+uDir.y);q=rot(an)*q;vec2 w=q/ar+.5;return mix(A(w),B(w),smoothstep(.35,.65,p));}
 if(uT==25){bool b=p>.5;float k=b?(p-.5)*2.:1.-p*2.;float hy=smoothstep(0.,.6,k),hx=smoothstep(0.,.25,k);vec2 q=u-.5;q.y/=max(hy,.006);q.x/=max(hx,.01);if(abs(q.x)>.5||abs(q.y)>.5)return vec3(0.);return (b?B(q+.5):A(q+.5))+(1.-hy)*.9;}
 if(uT==26){vec3 c=mix(A(u),B(u),smoothstep(.35,.65,p));vec3 s=vec3(0.);vec2 q=u-.5;for(int i=0;i<14;i++){vec2 w=.5+q*(1.-float(i)/14.*.65);s+=max(mix(A(w),B(w),smoothstep(.35,.65,p))-.45,0.);}return c+s/14.*bell*4.;}
 if(uT==27){vec2 g=uAR<1.?vec2(5.,8.):vec2(8.,5.);vec2 id=floor(u*g),f=fract(u*g)-.5;float q=clamp(p*2.-h1(id+floor(uRnd*9.))*.9,0.,1.);float an=ez(q)*3.14159,c=abs(cos(an));bool b=an>1.5708;f.x/=max(c,.001);if(abs(f.x)>.5)return vec3(.03);vec2 w=(id+f+.5)/g;return (b?B(w):A(w))*mix(.5,1.,c);}
 if(uT==28){float k=dot(u-.5,uDir)+.5;float w=e*1.3-.15;float s=smoothstep(w-.25,w,k)-smoothstep(w,w+.25,k);vec2 q=u+uDir*s*.22*(k<w?-1.:1.);return k<w?B(q):A(q);}
 if(uT==29){float b=1.-abs(cos(p*4.7))*pow(1.-p,1.6);b=p>=1.?1.:b;vec2 q=u-vec2(0.,1.-b);if(u.y>1.-b)return B(vec2(u.x,u.y-(1.-b)));return A(u)*(1.-.4*b);}
 if(uT==30){float m=smoothstep(.35,.65,p);vec2 g=u*ar*3.2+uRnd*5.;vec2 id=floor(g),f=fract(g)-.5;vec2 rn=vec2(h1(id+floor(uRnd*9.)),h1(id+3.1));float r=.12+.3*rn.x;vec2 c=f-(rn-.5)*.4;float d=length(c);float on=step(.45,rn.y)*(.5+.5*h1(id+8.));float inC=smoothstep(r,r-.04,d)*on;vec2 rf=-c*inC*.09*bell/ar;vec3 s=vec3(0.);
  for(int i=0;i<16;i++){float an=float(i)*2.39996,rr=sqrt(float(i)/16.)*bell*.045;vec2 q=u+rf+vec2(cos(an)/uAR,sin(an))*rr*min(uAR,1.);s+=mix(A(q),B(q),m);}s/=16.;float ring=smoothstep(.06,0.,abs(d-r))*smoothstep(0.,r,d)*on;return s*(1.+inC*.2*bell)+(s+.1)*ring*bell*.55;}
 if(uT==31){vec2 ct=vec2(.5)+(vec2(h1(vec2(uRnd,1.)),h1(vec2(uRnd,2.)))-.5)*.3;vec3 s=vec3(0.);float st=bell*.38;for(int i=0;i<24;i++){float k=1.-st*float(i)/23.;vec2 q=ct+(u-ct)*k;s+=e<.5?A(ct+(q-ct)/(1.+e*.9)):B(ct+(q-ct)/(1.+(1.-e)*.9));}s/=24.;return s+vec3(pow(bell,4.)*.3);}
 if(uT==32){vec2 d=abs(uDir.y)>.5?vec2(0.,sign(uDir.y)):vec2(sign(uDir.x),0.);vec3 s=vec3(0.),mx=vec3(0.);float L=bell*.65;vec2 base=u+d*(p<.5?e:e-1.)*.35;for(int i=0;i<24;i++){vec2 q=base+d*(float(i)/23.-.5)*L;vec3 c=p<.5?A(q):B(q);s+=c;mx=max(mx,c);}s/=24.;return mix(s,mx,.4*bell)*(1.+.2*bell);}
 if(uT==33){float n=ns(u*ar*3.+vec2(uRnd*9.,p*2.))*.6+ns(u*ar*9.-p*3.)*.4;float x=(uDir.x+uDir.y>0.?u.x:1.-u.x)*.6+u.y*.4;float w=n*.5+x*.7-(p*1.7-.35);float g=exp(-w*w*10.)*bell;vec3 c=mix(A(u),B(u),smoothstep(.4,.6,p));vec3 f=mix(vec3(1.,.32,.04),vec3(1.,.92,.7),smoothstep(.3,.9,g));return 1.-(1.-c)*(1.-f*min(1.,g*1.9))+vec3(1.,.45,.15)*bell*.12;}
 if(uT==34){float j=(h1(vec2(floor(p*14.),uRnd))-.5)*bell*.07;vec2 d=vec2(bell*.03+j,j*.4);vec2 q=(u-.5)/(1.+bell*.08)+.5;return p<.5?vec3(A(q+d).r,A(q).g,A(q-d).b):vec3(B(q+d).r,B(q).g,B(q-d).b);}
 if(uT==35){vec2 g=u*ar*220.;vec2 off=(vec2(h1(floor(g)),h1(floor(g)+7.))-.5)*.01*bell;off+=(vec2(ns(u*ar*18.+uRnd*9.),ns(u*ar*18.+4.))-.5)*.05*bell;vec2 q=u+off;return mix(A(q),B(q),smoothstep(.3,.7,p))*(1.+.08*bell);}
 if(uT==36){vec3 a=A((u-.5)/(1.+p*.06)+.5),b=B((u-.5)/(1.06-p*.06)+.5);vec3 sc=1.-(1.-a)*(1.-b);return mix(mix(a,sc,smoothstep(0.,.5,p)),b,smoothstep(.5,1.,p));}
 if(uT==37){float t=floor(p*20.);vec2 j=(vec2(h1(vec2(t,uRnd)),h1(vec2(t,uRnd+1.)))-.5)*.08*bell;float z=1.+bell*.12;vec2 q=(u-.5)/z+.5+j;return (p<.5?A(q):B(q))*(1.+bell*.1);}
 return B(u);}
void main(){o=vec4(tr(v),1.);}`;
export const FP = `#version 300 es
precision highp float;in vec2 v;out vec4 o;
uniform sampler2D uS,uO;uniform int uLook,uPart;uniform float uLA,uPA,uTime,uAR,uBeat,uPunch,uRgb,uFlash,uVig,uGrain,uBars,uLeak,uScan,uGlow,uFade,uHasO,uBri,uRays;uniform vec2 uShake,uPix;
uniform vec4 uG;uniform vec3 uSh,uHi,uCa,uCb;
${LIB}
vec3 S(vec2 u){return texture(uS,u).rgb;}
float lum(vec3 c){return dot(c,vec3(.299,.587,.114));}
float edge(vec2 u,float k){vec2 d=uPix*k;float a=lum(S(u+vec2(d.x,0))),b=lum(S(u-vec2(d.x,0))),c=lum(S(u+vec2(0,d.y))),e=lum(S(u-vec2(0,d.y)));return length(vec2(a-b,c-e));}
vec2 warp(vec2 u){
 vec2 ar=vec2(uAR,1.);
 if(uLook==4){vec2 g=vec2(uAR<1.?90.:160.);g.y=g.x/uAR;return (floor(u*g)+.5)/g;}
 if(uLook==6){u.x=.5-abs(u.x-.5);return u;}
 if(uLook==7){vec2 q=(u-.5)*ar;float a=atan(q.y,q.x)+uTime*.15,r=length(q);float k=6.28318/6.;a=abs(mod(a,k)-k*.5);return vec2(cos(a),sin(a))*r*.85/ar+.5;}
 if(uLook==8){if(uAR<1.){float i=floor(u.y*3.);u.y=(fract(u.y*3.)+1.)/3.;u.x=(u.x-.5)*(1.-.06*i-.1*uBeat*step(.5,abs(i-1.)))+.5;}else{float i=floor(u.x*3.);u.x=(fract(u.x*3.)+1.)/3.;u.y=(u.y-.5)*(1.-.06*i-.1*uBeat*step(.5,abs(i-1.)))+.5;}return u;}
 if(uLook==9)return fract(u*2.);
 if(uLook==10){vec2 q=(u-.5)*2.;float r=dot(q,q);return q*(1.+uLA*.13*r)*(1.-uLA*.1)*.5+.5;}
 if(uLook==12)return u+vec2(sin(u.y*28.+uTime*2.6)*.008,cos(u.x*24.+uTime*2.1)*.006)*uLA;
 if(uLook==17){vec2 g=vec2(uAR<1.?70.:125.);g.y=g.x/uAR;return (floor(u*g)+.5)/g;}
 if(uLook==23)return fract(u*3.);
 if(uLook==24){vec2 n=uAR<1.?vec2(2.,3.):vec2(3.,2.);vec2 f=fract(u*n);if(uAR<1.)f.y=(f.y-.5)*.6667+.5;else f.x=(f.x-.5)*.6667+.5;return f;}
 if(uLook==19)return u+vec2(h1(vec2(floor(uTime*12.),1.))-.5,h1(vec2(floor(uTime*12.),2.))-.5)*.005;
 return u;}
vec3 look(vec2 u,vec2 w,vec3 c){
 vec2 ar=vec2(uAR,1.);float l=lum(c);
 if(uLook==1){float e=edge(w,1.6);float ql=floor(l*5.+.5)/5.;vec3 q=clamp(c*(ql+.06)/(l+.06),0.,1.);q=mix(vec3(lum(q)),q,1.45);vec2 g=rot(.6)*(u*ar)*115.;float d=length(fract(g)-.5);float dots=smoothstep(.06,-.06,d-(.62-l*.62));q=mix(q,q*.62,dots*step(l,.72));q*=1.-smoothstep(.14,.34,e);return mix(c,q,uLA);}
 if(uLook==2){float e=edge(w,1.3)+edge(w,2.6)*.6;float hat=.5+.5*sin((u.x*uAR+u.y)*520.);float k=1.-smoothstep(.04,.4,e)*.95;k*=mix(1.,.72+.28*hat,smoothstep(.45,.15,l));return vec3(.97,.95,.9)*k*(.93+.07*ns(u*ar*90.));}
 if(uLook==3){float e=edge(w,1.8);vec3 n=.55+.45*cos(6.283*(u.y*.8+u.x*.35+uTime*.12+vec3(0.,.33,.67)));return c*mix(1.,.34,uLA)+n*smoothstep(.05,.4,e)*(1.1+uBeat)*uLA*1.5;}
 if(uLook==4){float ql=floor(l*7.+.5)/7.;return clamp(c*(ql+.06)/(l+.06),0.,1.);}
 if(uLook==5)return mix(uCa,uCb,smoothstep(.06,.9,l))*mix(1.,l+.45,.5);
 if(uLook==9){vec2 id=floor(u*2.);float i=id.x+id.y*2.;vec3 q=.5+.5*cos(6.283*(floor(l*4.+.5)/4.*.85+i*.23+vec3(0.,.33,.67)));return mix(q,vec3(lum(q)),.08)*(.55+.6*l);}
 if(uLook==10){vec2 q=(u-.5)*2.;vec3 k=c;k.r=S(w+(w-.5)*.008).r;k.b=S(w-(w-.5)*.008).b;return k;}
 if(uLook==11){float n=h1(vec2(floor(u.y*240.),floor(uTime*20.)));return vec3(.75,1.,.8)*pow(l,.9)*(.88+.12*step(.5,fract(u.y*160.)))+.03*n;}
 if(uLook==13){vec3 s=vec3(0.);for(int i=0;i<9;i++){vec2 d=vec2(float(i%3)-1.,float(i/3)-1.)*uPix*3.;s+=S(w+d);}s/=9.;float g=lum(s);g=smoothstep(.08,.82,g+.12*(ns(u*ar*7.)-.5));g=floor(g*5.+ns(u*ar*40.)*.7)/5.;g=min(g,1.-smoothstep(.09,.35,edge(w,2.))*.6);float ed=smoothstep(.02,.22+.1*ns(u*ar*6.),min(min(u.x*uAR,(1.-u.x)*uAR),min(u.y,1.-u.y)));vec3 paper=vec3(.95,.925,.86)*(.95+.05*ns(u*ar*160.));vec3 ink=mix(vec3(.08,.09,.1),paper,g);ink=mix(ink,ink*mix(vec3(1.),c*1.6,.35),.5);return mix(paper,ink,ed);}
 if(uLook==14){vec3 best=c;float bv=1e9;for(int s=0;s<4;s++){vec2 sg=vec2(s%2==0?1.:-1.,s<2?1.:-1.);vec3 m=vec3(0.),m2=vec3(0.);for(int i=0;i<3;i++)for(int j=0;j<3;j++){vec3 k=S(w+sg*vec2(float(i),float(j))*uPix*2.2);m+=k;m2+=k*k;}m/=9.;m2=abs(m2/9.-m*m);float q=m2.r+m2.g+m2.b;if(q<bv){bv=q;best=m;}}best=mix(vec3(lum(best)),best,1.35);return best*(.94+.12*ns(rot(.5)*u*ar*vec2(40.,160.)));}
 if(uLook==15){vec3 q=mix(vec3(.05,0.,.3),vec3(.9,.05,.5),smoothstep(0.,.4,l));q=mix(q,vec3(1.,.65,.05),smoothstep(.35,.65,l));return mix(q,vec3(1.,1.,.75),smoothstep(.65,.95,l));}
 if(uLook==16){vec2 d=(w-.5)*uLA*.04*(1.+uBeat);vec3 q=vec3(0.);q.r=S(w+d).r;q.g=S(w).g;q.b=S(w-d).b;vec3 g=vec3(S(w+d*2.).r,S(w-d*1.5).g,S(w-d*2.).b);return max(q,g*.75);}
 if(uLook==17){vec2 g=vec2(uAR<1.?70.:125.);g.y=g.x/uAR;float d=length(fract(u*g)-.5);return c*smoothstep(.5,.28,d)*1.5+c*.08;}
 if(uLook==18){float y=abs(u.y-.5);vec3 s=vec3(0.);float k=smoothstep(.14,.42,y)*.014;for(int i=0;i<12;i++){float an=float(i)*2.4;s+=S(w+vec2(cos(an)/uAR,sin(an))*k*sqrt(float(i)/12.));}s/=12.;return mix(vec3(lum(s)),s,1.35);}
 if(uLook==19){float f=.9+.1*h1(vec2(floor(uTime*14.),3.));vec3 q=vec3(l)*vec3(1.07,.97,.8)*f;float x=u.x*uAR;float sc=0.;for(int i=0;i<3;i++){float px=h1(vec2(floor(uTime*(3.+float(i))),float(i)))*uAR;sc+=smoothstep(.0016,0.,abs(x-px))*.35;}float du=smoothstep(.985,1.,ns(u*ar*60.+floor(uTime*12.)*7.));return q+sc*.5-du*.5;}
 if(uLook==20){vec3 s=vec3(0.);for(int i=0;i<16;i++){float an=float(i)*2.4;s+=max(S(w+vec2(cos(an)/uAR,sin(an))*.03*sqrt(float(i)/16.)),c);}s/=16.;return mix(c,1.-(1.-c)*(1.-s*.55),uLA);}
 if(uLook==23||uLook==24){vec2 n=uLook==23?vec2(3.):(uAR<1.?vec2(2.,3.):vec2(3.,2.));vec2 g=abs(fract(u*n)-.5);return mix(c,vec3(.02),step(.492,max(g.x,g.y)));}
 if(uLook==21){float w=smoothstep(-.06,.16,(c.r-c.b)+(l-.45)*.35);vec3 t=mix(vec3(.12,.62,.72),vec3(1.18,.72,.42),w)*(l*1.08+.02);vec3 q=mix(c,t,uLA*.62);return (q-.5)*(1.+.12*uLA)+.5;}
 if(uLook==22){vec3 h=vec3(0.);for(int i=0;i<8;i++){float an=float(i)*.7854;h+=max(S(w+vec2(cos(an)/uAR,sin(an))*.012)-.62,0.);}h/=8.;return c+vec3(1.,.38,.16)*lum(h)*2.6*uLA;}
 return c;}
vec3 part(vec2 u,vec3 c){
 vec2 q=u*vec2(uAR,1.);float t=uTime;
 if(uPart==11){vec2 p=(u-.5)*vec2(uAR,1.);float a=atan(p.y,p.x),r=length(p);float n=h1(vec2(floor(a*46.),floor(t*14.)));float m=step(.62,n)*smoothstep(.26+.2*h1(vec2(floor(a*46.),7.)),.75,r)*(.3+.7*uBeat);return mix(c,vec3(1.),m*uPA);}
 if(uPart==12){float a=atan(u.x-.15,1.25-u.y);float r=ns(vec2(a*9.+t*.12,t*.1))*.6+ns(vec2(a*22.-t*.2,3.))*.4;float m=smoothstep(.42,.85,r)*(1.-smoothstep(.1,1.35,length(u-vec2(.15,1.1))));return 1.-(1.-c)*(1.-vec3(1.,.86,.6)*m*uPA);}
 if(uPart==15){float ph=fract(t*.38);float d=(u.x*uAR*.7+u.y*.7)/(uAR*.7+.7)-(ph*1.8-.4);float m=exp(-d*d*260.)*.6+exp(-d*d*22.)*.12;return 1.-(1.-c)*(1.-vec3(1.,.97,.9)*m*uPA*(.7+.6*uBeat));}
 if(uPart==13){vec2 fp=vec2(.25+.5*(.5+.5*sin(t*.23)),.28+.1*sin(t*.31));vec2 d=(u-fp)*vec2(uAR,1.);float core=exp(-dot(d,d)*55.);float st=exp(-abs(d.y)*80.)*exp(-abs(d.x)*1.5);vec3 f=vec3(1.,.82,.55)*core*1.1+vec3(.45,.75,1.)*st*.65;vec2 gc=vec2(1.)-fp;for(int i=1;i<4;i++){vec2 gp=mix(fp,gc,float(i)*.32);float r=.03+.025*float(i);float gd=length((u-gp)*vec2(uAR,1.));f+=vec3(.5,.8,1.)*smoothstep(r,r*.6,gd)*.1;}f*=(.8+.4*uBeat)*uPA;return 1.-(1.-c)*(1.-min(f,vec3(1.)));}
 if(uPart==14){float fr=floor(t*18.);float m=0.;for(int i=0;i<6;i++){float fi=float(i);vec2 pp=vec2(h1(vec2(fr,fi)),h1(vec2(fr,fi+9.)));float r=.002+.004*h1(vec2(fr,fi+4.));m+=smoothstep(r,r*.3,length((u-pp)*vec2(uAR,1.)))*step(.4,h1(vec2(fr,fi+2.)));}float sx=h1(vec2(fr,77.));m+=step(.55,h1(vec2(fr,55.)))*smoothstep(.0016,0.,abs(u.x-sx-sin(u.y*9.+fr)*.004))*.7;vec3 k=step(.5,h1(vec2(fr,33.)))>.5?vec3(.95,.92,.85):vec3(.04);return mix(c,k,clamp(m,0.,1.)*.75*uPA)*(1.-.04*uPA*h1(vec2(fr,5.)));}
 for(int i=0;i<4;i++){
  float f=float(i),k=3.2+f*1.9;vec2 p=q*k;float sp=.55+.2*f;
  if(uPart==1){p.y+=t*sp*.9;p.x+=sin(t*.5+f*2.+p.y*.4)*.35;}
  else if(uPart==2||uPart==10){p.y-=t*sp*.7;p.x+=sin(t*.8+f+p.y)*.16;}
  else if(uPart==3){p.y+=t*sp*1.5;p.x+=sin(t+f*3.)*.15;}
  else if(uPart==6){p=q*vec2(26.+f*9.,2.2+f*.6);p.x+=p.y*.7;p.y+=t*(5.+f*1.5);}
  else if(uPart==7){p.y+=t*sp*.8;p.x-=t*sp*.5;p.x+=sin(t*.7+p.y)*.3;}
  else if(uPart==8){p.y-=t*sp*1.1;p.x+=sin(t*1.3+p.y*1.4+f)*.3;}
  else if(uPart==4){p=q*(1.6+f*.7);p+=vec2(sin(t*.13+f),t*.06*(f-1.5));}
  else {p+=vec2(t*.03*(f+1.),0.);}
  vec2 id=floor(p),g=fract(p)-.5;vec2 rn=vec2(h1(id+f*17.),h1(id+f*31.+5.));float r3=h1(id+f*53.+9.);
  if(uPart==6){float m=step(.72,rn.x)*smoothstep(.5,.0,abs(g.y))*smoothstep(.12,.0,abs(g.x));c+=vec3(.75,.85,1.)*m*.32*uPA;continue;}
  g-=(rn-.5)*.55;float on=step(r3,uPart==3?.5:uPart==5?.4:.42);if(on<.5)continue;
  if(uPart==1){float s=.06+.07*rn.x;c=mix(c,vec3(1.),smoothstep(s,s*.25,length(g))*.85*uPA);}
  else if(uPart==2){float s=.13+.12*rn.x;vec2 w=rot(sin(t+rn.y*6.)*.35)*g/s;float d=heart(w*.9);c=mix(c,mix(vec3(1.,.28,.45),vec3(1.,.62,.72),rn.y),smoothstep(.06,-.06,d)*.85*uPA);}
  else if(uPart==3){vec2 w=rot(t*(1.+rn.x*3.)+rn.y*6.)*g;w.y/=max(.15,abs(cos(t*(2.+rn.y*3.))));float m=step(abs(w.x),.1)*step(abs(w.y),.055);vec3 k=.55+.45*cos(6.283*(rn.x+vec3(0.,.33,.67)));c=mix(c,k,m*.95*uPA);}
  else if(uPart==4){float s=.16+.2*rn.x,d=length(g);float m=smoothstep(s,s-.02,d)*(.35+.65*smoothstep(s*.5,s,d));vec3 k=mix(vec3(1.,.8,.5),vec3(1.,.6,.8),rn.y);c=1.-(1.-c)*(1.-k*m*.38*uPA*(.6+.4*sin(t+rn.x*9.)));}
  else if(uPart==5){float tw=pow(max(0.,sin(t*(1.6+rn.x*2.)+rn.y*6.28)),3.);float d=abs(g.x)*abs(g.y);float m=smoothstep(.0035,0.,d)*smoothstep(.26,0.,length(g))+smoothstep(.05,0.,length(g));c+=vec3(1.,.95,.8)*m*tw*uPA;}
  else if(uPart==7){float s=.11+.07*rn.x;vec2 w=rot(t*(.8+rn.x)+rn.y*6.28)*g;w.x/=max(.3,abs(sin(t*1.1+rn.x*6.)));w/=s;float d=length(vec2(w.x*1.5,w.y))-1.;float nt=length(w-vec2(0.,1.05))-.28;c=mix(c,mix(vec3(1.,.72,.8),vec3(1.,.88,.92),rn.y),smoothstep(.1,-.1,max(d,-nt))*.92*uPA);}
  else if(uPart==8){float s=.03+.03*rn.x;float m=smoothstep(s*3.,0.,length(g));c+=vec3(1.,.6,.18)*m*m*(.7+.6*sin(t*7.+rn.y*20.))*uPA;}
  else if(uPart==10){float s=.14+.16*rn.x,d=length(g);float m=smoothstep(s,s-.015,d)*smoothstep(s*.72,s,d);float hl=smoothstep(s*.22,0.,length(g-vec2(-s*.4,s*.4)));vec3 k=.75+.25*cos(6.283*(rn.y+g.x*2.+vec3(0.,.33,.67)));c=1.-(1.-c)*(1.-k*(m*.7+hl*.9)*uPA);}
 }
 return c;}
void main(){
 vec2 u=(v-.5)/(1.+uPunch+abs(uShake.x)*2.+abs(uShake.y)*2.)+.5+uShake,w=warp(u);
 vec3 c;if(uRgb>.0004){vec2 d=(u-.5)*uRgb*2.+vec2(uRgb,0.);c=vec3(S(w+d).r,S(w).g,S(w-d).b);}else c=S(w);
 if(uLook>0)c=look(u,w,c);
 if(uGlow>.01){vec3 g=vec3(0.);for(int i=0;i<8;i++){float an=float(i)*.7854;g+=textureLod(uS,w+vec2(cos(an)/uAR,sin(an))*.018,4.).rgb;}g/=8.;c=1.-(1.-c)*(1.-max(g-.35,0.)*uGlow*1.3);}
 float l=lum(c);c=mix(vec3(l),c,uG.x);c=(c-.5)*uG.y+.5+uBri;c+=vec3(uG.z,uG.z*.25,-uG.z);l=clamp(l,0.,1.);c+=uSh*(1.-l)*(1.-l)*2.+uHi*l*l*2.;c=c*(1.-uG.w)+uG.w*vec3(.62,.6,.6);
 if(uLeak>.01){vec2 q=v*vec2(uAR,1.);float t=uTime*.35;float g=smoothstep(.75,0.,length(q-vec2(uAR*(.5+.62*sin(t)),.15+.3*sin(t*.7)+.2)))+.7*smoothstep(.6,0.,length(q-vec2(uAR*(.5-.6*cos(t*.8)),.9)));c=1.-(1.-clamp(c,0.,1.))*(1.-vec3(1.,.5,.22)*g*uLeak*(.7+.3*sin(t*2.3)));}
 if(uPart>0)c=part(v,clamp(c,0.,1.));
 c+=vec3(uFlash);
 if(uScan>.01){c*=1.-uScan*(.5+.5*sin(v.y*900.));c+=uScan*.15*smoothstep(.02,0.,abs(fract(v.y+uTime*.13)-.5));}
 vec2 q=v-.5;c*=1.-uVig*smoothstep(.25,.95,dot(q,q)*2.2);
 if(uLook==10){vec2 k=(u-.5)*2.;c*=smoothstep(1.+(1.-uLA)*9.,.93+(1.-uLA)*9.,length(k*vec2(.78,.78)));}
 c+=(h1(v*vec2(977.,1021.)+fract(uTime*7.13))-.5)*uGrain*2.;
 c*=uFade;
 if(uBars>.001)c*=step(uBars,v.y)*step(v.y,1.-uBars);
 if(uHasO>.5){vec4 t=texture(uO,vec2(v.x,1.-v.y));c=c*(1.-t.a)+t.rgb;}
 o=vec4(clamp(c,0.,1.),1.);}`;
