// Sample the smooth folds in design space. Keep the weave at display resolution.
function silkRenderer(canvas){
  const gl=canvas.getContext('webgl2',{alpha:false,antialias:false,depth:false})
  if(!gl)return null
  const program=gl.createProgram()
  function attach(type,source){
    const shader=gl.createShader(type)
    gl.shaderSource(shader,source)
    gl.compileShader(shader)
    if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader))
    gl.attachShader(program,shader)
    gl.deleteShader(shader)
  }
  attach(gl.VERTEX_SHADER,`#version 300 es
  void main(){
    vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);
    gl_Position=vec4(p,0,1);
  }`)
  attach(gl.FRAGMENT_SHADER,`#version 300 es
  precision highp float;
  uniform highp sampler2D profile;
  uniform vec3 viewport;
  out vec4 outColor;
  float bell(float v){return exp(-v*v);}
  vec4 sampleFold(float u,int row){
    float columns=float(textureSize(profile,0).x);
    return texture(profile,vec2((u*(columns-1.)+.5)/columns,(float(row)+.5)/20.));
  }
  void main(){
    float x=floor(gl_FragCoord.x),scale=viewport.x/960.;
    float y=(viewport.y-ceil(gl_FragCoord.y))/scale+viewport.z;
    float u=x/viewport.x, light=.28, silk=0.;
    for(int k=0;k<10;k++){
      vec4 a=sampleFold(u,k*2);
      float dy=y-a.x,v=dy/a.y;
      if(v< -1.4)continue;
      if(v<0.){
        light*=1.-(.76+.15*a.z)*exp(v*4.8);
        continue;
      }
      vec4 b=sampleFold(u,k*2+1);
      float lobe=(v-b.y)/b.z;
      float diffuse=(.37+.11*a.z+.22*a.w)*bell((v-.65)/1.16);
      float spec=b.x*(.35*bell(lobe*.42)+.29*bell(lobe)+.14*bell(lobe*2.9));
      float lip=(.1+.16*a.w)*exp(-v*33.);
      float bounce=.17*bell((v-1.68-.38*a.z)/.49);
      light=mix(light,.094+diffuse+spec+lip+bounce-.26*exp(-v*6.),min(1.,(dy*scale+.3)*.87));
      silk=sin(171.*v+8.*u)+.65*cos(257.*v-18.*u)+.7*sin(2.58*x+6.*v);
    }
    vec2 d=vec2(u,y/540.)-vec2(.51,.43);
    float l=max(0.,light-.115*dot(d,d));
    float noise=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837))));
    float grain=(silk*2.+(noise-.5)*9.)*(.36+l);
    vec3 color=vec3(43,2,28)+vec3(356,31,128)*l+vec3(-134,87,21)*l*l;
    outColor=vec4((color+vec3(0,51,18)*max(0.,l-.72)+grain)/255.,1.);
  }`)
  gl.linkProgram(program)
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program))
  gl.useProgram(program)
  const viewport=gl.getUniformLocation(program,'viewport')
  gl.bindTexture(gl.TEXTURE_2D,gl.createTexture())
  const linear=gl.getExtension('OES_texture_float_linear')
  for(const filter of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])
    gl.texParameteri(gl.TEXTURE_2D,filter,linear?gl.LINEAR:gl.NEAREST)
  let data
  return (t,{width,height,top},draw)=>{
    const columns=(linear?Math.min(960,width):width)+1
    if(data?.length!==80*columns){
      data=new Float32Array(80*columns)
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA32F,columns,20,0,gl.RGBA,gl.FLOAT,null)
    }
    draw(null,t,false,{width:columns,height,top,profile:data})
    gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,columns,20,gl.RGBA,gl.FLOAT,data)
    gl.viewport(0,0,width,height)
    gl.uniform3f(viewport,width,height,top)
    gl.drawArrays(gl.TRIANGLES,0,3)
  }
}
