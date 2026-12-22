const fs=require('node:fs'), path=require('node:path');
const modules=fs.existsSync('node_modules/three')?'node_modules':'../Yeouido/node_modules';
const lib=path.resolve(modules), esbuild=require(path.join(lib,'esbuild'));
const wasm=fs.readFileSync('build/core.wasm');
const meshes=require('node:zlib').gzipSync(fs.readFileSync('src/foundry.bin'),{level:9});
const instance = new WebAssembly.Instance(new WebAssembly.Module(wasm)).exports;
if(instance.ballistic(5,4,10,1)!==4 || Math.abs(instance.impact_time(1,0,8,1)-.5)>.001) throw Error('Native core failed');
const code=esbuild.buildSync({entryPoints:['src/main.js'],write:false,bundle:true,format:'iife',target:'chrome110',
    loader:{'.glb':'binary'},define:{NATIVE_ENGINE:JSON.stringify(wasm.toString('base64')),FOUNDRY_PACK:JSON.stringify(meshes.toString('base64'))},nodePaths:[lib],minify:true,legalComments:'inline',charset:'utf8'}).outputFiles[0].text;
const titleStyle=fs.readFileSync('src/title.css','utf8').replace('TITLE_ART','data:image/webp;base64,'+fs.readFileSync('src/title.webp').toString('base64'));
const koreanCss='@font-face{font-family:"Korean UI";src:url(data:font/woff;base64,'+fs.readFileSync('src/korean-ui.woff').toString('base64')+') format("woff");font-weight:100 900;font-display:swap;}';
const html=fs.readFileSync('src/game.html','utf8').replace('<!--THREE-LICENSE-->',()=> '<!--\nThree.js r180\n'+fs.readFileSync(path.join(lib,'three/LICENSE'),'utf8')+'\n-->')
    .replace('/*KOREAN_FONT*/',()=>koreanCss)
    .replace('/*TITLE_STYLE*/',()=>titleStyle)
    .replace('<!--GAME-->',()=>'<script>'+code.replace(/<\/script/gi,'<\\/script')+'</script>');
fs.writeFileSync('MetalSug4D.html',html);
console.log('MetalSug4D.html',Buffer.byteLength(html),'bytes, embedded core',wasm.length,'bytes');
