import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { CONFIG } from '../config/config.js';

export const kraken = { ...CONFIG.blobs.find(b => b.id === 'shark'), id: 'kraken', name: 'KRAKEN',
  model: 'boss_kraken', color: 0x9942db, rarity: 'legendary' };
export const krakenMatch = (mode, arena) => arena === 'cove' && ['easy', 'medium', 'hard'].includes(mode);

const gold = 0xffbb40, wood = 0x713821, iron = 0x222037, red = 0xda1836;
function part(parent, geometry, color, x, y, z) {
  const mesh = new T.Mesh(geometry, new T.MeshStandardMaterial({color, roughness: .55}));
  mesh.position.set(x,y,z);
  parent.add(mesh);
  return mesh;
}
function oval(p,c,x,y,z,w,h,d) {
  const o = part(p,new T.SphereGeometry(1,20,14),c,x,y,z);
  o.scale.set(w,h,d);
  return o;
}
function rod(p,c,x,y,z,r,h) {
  return part(p,new T.CylinderGeometry(r,r,h,16),c,x,y,z);
}
const block = (p,c,x,y,z,w,h,d) => part(p,new T.BoxGeometry(w,h,d),c,x,y,z);
function curve(p,c,points,r) {
  const path = new T.CatmullRomCurve3(points.map(v => new T.Vector3(...v)));
  return part(p,new T.TubeGeometry(path,16,r,8,false),c,0,0,0);
}
// One draw call for each rigid assembly, with the original paint baked into vertex colours.
function batch(group) {
  const pieces = group.children.map(o => {
    o.updateMatrix();
    const g = o.geometry.toNonIndexed().applyMatrix4(o.matrix);
    const colors = new Float32Array(g.attributes.position.count * 3);
    for (let i=0;i<colors.length;i+=3) o.material.color.toArray(colors,i);
    g.setAttribute('color',new T.BufferAttribute(colors,3));
    o.geometry.dispose(); o.material.dispose();
    return g;
  });
  group.clear();
  const mesh = new T.Mesh(mergeGeometries(pieces),new T.MeshStandardMaterial({vertexColors:true,roughness:.52}));
  group.add(mesh);
  return mesh;
}

export function makeKraken() {
  const root = new T.Group(), body = new T.Group();
  root.add(body);
  const purple=0x9235d6;
  oval(body,purple,0,.58,0,.52,.55,.46);
  oval(body,red,0,.95,0,.449,.12,.402);
  oval(body,red,-.415,.94,.09,.108,.106,.105);
  oval(body,red,-.51,.89,.09,.145,.065,.055).rotation.z=.53;
  oval(body,gold,0,.972,.392,.105,.103,.036);
  oval(body,0xfff0cc,0,.982,.416,.07,.062,.018);
  oval(body,0xfff0cc,0,.93,.414,.043,.028,.018);
  for(const s of [-1,1]){
    oval(body,iron,s*.026,.984,.429,.016,.022,.008);
    const x=s*.191, yaw=s*.32, pitch=-.14;
    const tilt=(m,rx=pitch,ry=yaw,rz=0)=>{m.rotation.set(rx,ry,rz);return m;};
    tilt(oval(body,0xfffaff,x,.692,.388,.15,.164,.072));
    tilt(oval(body,0x085e79,x*.94,.69,.42,.115,.132,.046));
    tilt(oval(body,0x140b27,x*.94,.704,.436,.095,.11,.035));
    tilt(oval(body,0xffffff,x*.94-.036,.751,.462,.033,.035,.014));
    tilt(oval(body,0x361146,x,.841,.372,.154,.033,.038),-.38,s*.28,s*.37);
    tilt(oval(body,0xe45eb8,s*.302,.53,.366,.052,.024,.022),0,s*.55,0);
    const arm=new T.Group();
    arm.position.set(s*.38,.354,0);
    arm.name='tentacle'+s;
    const path=new T.CatmullRomCurve3([[0,0,0],[s*.15,-.035,.01],[s*.29,.05,.03],[s*.31,.225,.045],[s*.245,.28,.07]].map(v=>new T.Vector3(...v)));
    const tube=new T.TubeGeometry(path,22,1,12,false);
    const pos=tube.attributes.position;
    for(let i=0;i<=22;i++){
      const center=path.getPointAt(i/22), r=.125-.072*i/22;
      for(let j=0;j<=12;j++){
        const k=i*13+j, v=new T.Vector3().fromBufferAttribute(pos,k).sub(center).multiplyScalar(r).add(center);
        pos.setXYZ(k,v.x,v.y,v.z);
      }
    }
    tube.computeVertexNormals();
    part(arm,tube,purple,0,0,0);
    oval(arm,purple,s*.245,.28,.07,.054,.054,.054);
    for(const f of [.5,.66,.815]){
      const v=path.getPointAt(f);
      oval(arm,0x47e3da,v.x,v.y,v.z+.12-.072*f,.038,.038,.022);
    }
    batch(arm);
    root.add(arm);
  }
  for(let i=0;i<6;i++){
    const a=(i+.5)*Math.PI/3;
    oval(body,purple,.34*Math.sin(a),.152,.34*Math.cos(a),.175,.155,.32).rotation.y=a;
  }
  oval(body,0x370d38,0,.49,.442,.105,.077,.026);
  oval(body,0xff6295,0,.457,.46,.063,.033,.012);
  batch(body);
  return root;
}

function cannon(root,s) {
  const base=new T.Group();
  base.position.set(s*7.35,0,-3.42);
  base.rotation.y=-s*1.1;
  root.add(base);
  const carriage = new T.Group();
  block(carriage,wood,0,.29,0,.84,.31,1.24);
  for(const side of [-1,1]){
    block(carriage,0xad4824,side*.36,.49,0,.12,.45,.82);
    for(const z of [-.39,.39]){
      rod(carriage,wood,side*.48,.21,z,.21,.15).rotation.z=Math.PI/2;
      rod(carriage,gold,side*.565,.21,z,.081,.05).rotation.z=Math.PI/2;
    }
  }
  batch(carriage);
  base.add(carriage);
  const barrel=new T.Group();
  rod(barrel,iron,0,0,.21,.305,1.28).rotation.x=Math.PI/2;
  oval(barrel,iron,0,0,-.4,.31,.30,.28);
  for(const z of [-.34,.51,.83]) rod(barrel,gold,0,0,z,.336,.085).rotation.x=Math.PI/2;
  rod(barrel,0x0c0914,0,0,.879,.247,.025).rotation.x=Math.PI/2;
  batch(barrel);
  barrel.position.y=.76;
  barrel.rotation.x=-.39;
  base.add(barrel);
  const flash = new T.Group();
  flash.position.set(0,.76+Math.sin(.39)*1.2,1.15);
  for(let i=0;i<9;i++){
    const m=new T.Mesh(new T.IcosahedronGeometry(.13,0),new T.MeshBasicMaterial({color:i%2?0xffb131:0xfff5aa}));
    flash.add(m);
  }
  flash.visible=false;
  base.add(flash);
  return time=>{
    flash.visible=time<.58;
    barrel.position.z=-.24*Math.max(0,1-time*4);
    if(!flash.visible) return;
    flash.children.forEach((m,i)=>{
      m.position.set(Math.cos(i*2.4)*time*1.6,time*(2+i*.3)-4*time*time,time*(2+i%3));
      m.scale.setScalar((1-time/.58)*(i?1:3));
    });
  };
}

export function createDeck(root,stale) {
  const rails=new T.Group();
  root.add(rails);
  const tex=new T.TextureLoader().load('textures/deck.jpg',stale);
  tex.colorSpace=T.SRGBColorSpace;
  tex.wrapS=tex.wrapT=T.RepeatWrapping;
  tex.repeat.set(2.7,2.7);
  tex.anisotropy=4;
  const floor=part(root,new T.PlaneGeometry(32,20),0xe1e3ed,0,0,5.5);
  floor.material.map=tex;
  floor.rotation.x=-Math.PI/2;
  floor.receiveShadow=true;
  block(rails,wood,0,.16,-4.36,32,.32,.24);
  block(rails,gold,0,.33,-4.36,32,.045,.26);
  const flags=[];
  for(let i=-7;i<=7;i++){
    const x=2*i;
    rod(rails,wood,x,.48,-4.36,.091,.96);
    rod(rails,gold,x,.84,-4.36,.104,.076);
    oval(rails,gold,x,.96,-4.36,.107,.075,.106);
    if(i===7) break;
    curve(rails,0xeeb575,[[x,.82,-4.36],[x+1,.655,-4.36],[x+2,.82,-4.36]],.042);
    const flag=part(root,new T.PlaneGeometry(.87,.49,8,2),i%2 ? red : iron,x+1,.48,-4.29);
    flag.material.side=T.DoubleSide;
    const pos=flag.geometry.attributes.position;
    for(let j=0;j<pos.count;j++){
      const v=flag.geometry.attributes.uv.getY(j);
      pos.setX(j,pos.getX(j)*(.06+.94*v));
      pos.setY(j,pos.getY(j)-.07*(1-Math.abs(pos.getX(j))/.435));
    }
    flags.push(flag);
  }
  batch(rails);
  const guns=[cannon(root,-1),cannon(root,1)];
  let shot=1;
  return {
    fire(){shot=0;},
    update(dt,t){
      shot+=dt;
      for(const gun of guns) gun(shot);
      flags.forEach((flag,i)=>{
        const pos=flag.geometry.attributes.position;
        for(let j=0;j<pos.count;j++) pos.setZ(j,(1-flag.geometry.attributes.uv.getY(j))*(.15+.11*Math.sin(4*t+i+pos.getX(j)*5)));
        pos.needsUpdate=true;
      });
    }
  };
}
