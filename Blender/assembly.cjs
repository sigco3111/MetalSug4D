// Bring the unchanged game geometry into the .blend as registration meshes.
// This lets an artist inspect the new movable assemblies in context. The
// reference collections are never exported back into the runtime asset pack.
const fs=require('node:fs'),path=require('node:path'),zlib=require('node:zlib');
const lib=path.resolve(fs.existsSync('node_modules/esbuild')?'node_modules':'../Yeouido/node_modules');
const THREE=require(path.join(lib,'three')),esbuild=require(path.join(lib,'esbuild'));
const source=fs.readFileSync('src/models.js','utf8').replace("import {casting} from './foundry.js';","const casting=()=>new THREE.Group();");
const load=esbuild.transformSync(source,{format:'cjs'}).code;
const sceneModule={exports:{}};
new Function('module','THREE',load)(sceneModule,THREE);
const make=sceneModule.exports.createModels(THREE);
const chunks=[];
for(const name of ['slug','hero','heli','gun','bunker']){
 const model=make(name);model.updateMatrixWorld(true);
 model.traverse(obj=>{
  if(!obj.isMesh)return;
  const geom=obj.geometry;
  const {position,color,normal}=geom.attributes;
  if(!color||!normal||!geom.index)return;
  const indices=geom.index.array;
  const text=Buffer.from(name+'/'+(obj.name||obj.parent.name));
  const n=obj.isInstancedMesh?obj.count:1;
  const header=Buffer.alloc(20);header.writeUInt32LE(text.length);header.writeUInt32LE(position.count,4);
  header.writeUInt32LE(indices.length,8);header.writeUInt32LE(n,12);header.writeFloatLE(obj.material.metalness||0,16);
  chunks.push(header,text);
  for(const attr of [position,normal,color])chunks.push(Buffer.from(attr.array.buffer));
  chunks.push(Buffer.from(new Uint32Array(indices).buffer));
  for(let i=0;i<n;i++){
    const transform=new THREE.Matrix4();
    if(obj.isInstancedMesh)obj.getMatrixAt(i,transform);
    chunks.push(Buffer.from(new Float32Array(transform.premultiply(obj.matrixWorld).elements).buffer));
  }
 });
}
fs.mkdirSync('build/studio',{recursive:true});
fs.writeFileSync('build/studio/registry.gz',zlib.gzipSync(Buffer.concat(chunks)));
