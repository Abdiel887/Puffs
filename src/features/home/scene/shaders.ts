// Same studio and materials as the V10 offline render.
export const studioVertex = `precision highp float;
out vec2 ndc;
void main(){vec2 q=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2))*2.-1.;ndc=q;gl_Position=vec4(q,0,1);}
`;

export const studioFragment = `precision highp float;
in vec2 ndc;out vec4 frag;
uniform mat4 invVP;uniform vec3 eye;uniform vec2 p0,p1;uniform float beat,frameScale;
float gauss(vec2 p,vec2 c,vec2 s){vec2 d=(p-c)/s;return exp(-dot(d,d)*1.8);}
void main(){
 vec4 near=invVP*vec4(ndc,-1.,1.);vec4 far=invVP*vec4(ndc,1.,1.);vec3 dir=normalize(far.xyz/far.w-near.xyz/near.w);
 float t=-eye.z/dir.z;vec3 hit=eye+t*dir;
 vec2 q=vec2(ndc.x,(ndc.y-1.)*frameScale+1.);
 float spot=exp(-dot((q-vec2(-.18,.28))*vec2(1.06,.69),(q-vec2(-.18,.28))*vec2(1.06,.69))*2.8);
 float wall=.012+.165*spot + .035*beat*spot;
 vec3 col=vec3(wall*.97,wall*.985,wall*1.02);
 if(t>0.){
  float horizon=smoothstep(4.4,13.,hit.y);
  float f=gauss(hit.xy,vec2(0.,0.),vec2(3.55,4.2));
  float shine=gauss(hit.xy,vec2(-1.05+1.2*beat,1.4),vec2(2.25,3.4));
  float broad=gauss(hit.xy,vec2(.24,3.2),vec2(4.,2.9));
  float sh=clamp(gauss(hit.xy,p0,vec2(.63,.48))+.88*gauss(hit.xy,p1,vec2(.73,.56)),0.,1.);
  vec2 grainCell=floor(hit.xy*155.);
  float grit=fract(sin(dot(grainCell,vec2(127.1,311.7)))*43758.5453)-.5;
  float v=.013+.070*f+(.075+.48*beat)*shine+.05*broad;
  v*=1.-sh*.82;
  v+=grit*.023*(.20+.80*clamp(v*3.0,0.,1.));
  vec3 floorcol=vec3(v*.99,v,v*1.02);
  col=mix(floorcol,col,horizon*.985);
 }
 float vignette=1.-.27*pow(min(1.,length(q*vec2(.78,.64))),1.8);
 frag=vec4(col*vignette,1.);
}`;

export const productVertex = `precision highp float;
in vec3 position;in vec3 normal;in vec2 uv;
uniform mat4 projectionMatrix,viewMatrix,modelMatrix;uniform vec3 dims;uniform float radius,mirror;
out vec3 pos,vNormal;out vec2 vUv;out vec3 localP;
void main(){
 // Round the corners of a fully three-dimensional cuboid.
 vec3 b=position*dims*.5;vec3 inner=max(dims*.5-vec3(radius),vec3(.008));vec3 c=clamp(b,-inner,inner);vec3 delta=b-c;
 vec3 n=length(delta)>.0001?normalize(delta):normal;
 vec3 p=c+n*radius;localP=p;vec4 wp=modelMatrix*vec4(p,1.);
 pos=wp.xyz;vNormal=normalize(mat3(modelMatrix)*n);vUv=uv;
 if(mirror>.5){wp.z=-wp.z;vNormal.z=-vNormal.z;}
 gl_Position=projectionMatrix*viewMatrix*wp;
}`;

export const productFragment = `precision highp float;
in vec3 pos,vNormal,localP;in vec2 vUv;out vec4 frag;
uniform sampler2D t0,t1;uniform vec3 eye,tint;uniform float mixV,textureOn,rough,mirror,beat,metal,gloss,mipBias;
void main(){
 vec3 n=normalize(vNormal);vec3 wp=pos;if(mirror>.5){wp.z=-wp.z;n.z=-n.z;}
 vec3 view=normalize(eye-wp);
 vec3 key=normalize(vec3(-3.5,-3.1,5.5)-wp),fill=normalize(vec3(3.8,-2.3,3.4)-wp),rim=normalize(vec3(-.8,3.8,4.8)-wp);
 vec3 raw=tint;
 if(textureOn>.001){raw=texture(t0,vUv,mipBias).rgb; if(mixV>.001)raw=mix(raw,texture(t1,vUv,mipBias).rgb,mixV);}
 vec3 base=mix(tint,raw,textureOn);base=pow(max(base,vec3(.001)),vec3(2.2));
 float kd=max(0.,dot(n,key));float fd=max(0.,dot(n,fill));float rd=max(0.,dot(n,rim));
 float diff=.38+.93*kd+.25*fd+.55*rd;
 float sk=pow(max(0.,dot(n,normalize(key+view))),mix(132.,14.,rough));float sf=pow(max(0.,dot(n,normalize(fill+view))),mix(115.,9.,rough));float sr=pow(max(0.,dot(n,normalize(rim+view))),mix(150.,12.,rough));
 float e=1.-max(0.,dot(n,view));float edge=e*e*e;
 float softbox=pow(max(0.,dot(n,normalize(key+view))),mix(42.,6.,rough));
 vec3 linear=base*diff+vec3(.84,.91,1.)*(gloss*(.11*sk+.07*sf+.27*sr+.08*softbox)+.053*edge*(.23+rd));
 linear+=metal*base*.22*sk;
 vec3 col=pow(max(linear,vec3(0.)),vec3(1./2.2));
 if(mirror>.5){float fade=exp(-abs(pos.z)*2.25);col*=.66;frag=vec4(col,.18*fade); }
 else frag=vec4(min(col,vec3(1.)),1.);
}`;
