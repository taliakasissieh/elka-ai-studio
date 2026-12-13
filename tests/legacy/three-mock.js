(function(){
 function V(){this.x=0;this.y=0;this.z=0;} V.prototype.set=function(x,y,z){[x,y,z].forEach(v=>{if(v!==undefined&&!Number.isFinite(v))throw new Error('NaN in vector set')});this.x=x;this.y=y;this.z=z;return this;};
 class Obj{constructor(){this.position=new V();this.rotation=new V();this.children=[];this.userData={};this.visible=true;}add(o){if(!o)throw new Error('add undefined');this.children.push(o);}remove(o){this.children=this.children.filter(c=>c!==o);}traverse(f){f(this);this.children.forEach(c=>c.traverse(f));}lookAt(x,y,z){[x,y,z].forEach(v=>{if(!Number.isFinite(v))throw new Error('NaN lookAt')});}}
 class Geo{constructor(...a){a.forEach(v=>{if(typeof v!=='number'||!(v>0))throw new Error('bad geometry arg '+JSON.stringify(a));});}dispose(){}}
 class Mat{constructor(o){Object.assign(this,o||{});this.userData={};}dispose(){}}
 class Mesh extends Obj{constructor(g,m){super();if(!(g instanceof Geo)||!(m instanceof Mat))throw new Error('bad mesh');this.geometry=g;this.material=m;}}
 let renders=0;
 window.THREE={sRGBEncoding:1,PCFSoftShadowMap:2,ACESFilmicToneMapping:3,
  WebGLRenderer:class{constructor(){this.domElement=document.createElement('canvas');this.shadowMap={};}setPixelRatio(){}setSize(w,h){this.domElement.width=w;this.domElement.height=h;}render(s,c){renders++;s.traverse(o=>{['x','y','z'].forEach(k=>{if(!Number.isFinite(o.position[k]))throw new Error('NaN position')})});window.__renders=renders;window.__meshes=0;s.traverse(o=>{if(o instanceof Mesh)window.__meshes++;});}},
  Scene:class extends Obj{},Group:class extends Obj{},Mesh,
  PerspectiveCamera:class extends Obj{constructor(){super();this.aspect=1;}updateProjectionMatrix(){}},
  HemisphereLight:class extends Obj{},DirectionalLight:class extends Obj{constructor(){super();this.target=new Obj();this.shadow={mapSize:new V(),camera:{},bias:0};this.shadow.mapSize.set=(a,b)=>{};}},
  BoxGeometry:class extends Geo{},PlaneGeometry:class extends Geo{},SphereGeometry:class extends Geo{},CylinderGeometry:class extends Geo{},
  MeshStandardMaterial:Mat,Color:class{constructor(c){this.c=c;}},CanvasTexture:class{constructor(c){if(!c||!c.getContext)throw new Error('bad canvas');}},Texture:class{constructor(i){this.image=i;}}};
})();
