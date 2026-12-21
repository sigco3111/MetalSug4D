import * as T from 'three';
// Two nested, texel-stable, sun-space cascades for a camera that can change
// from a gun sight to a 40 m command view without rebuilding its lights.
// Both shadow casters get the exact same direction. Only the first contributes
// energy. The second supplies the bank and skyline depth outside the near map.
export function cascadeSun(renderer,scene,key,basic){
  const available=!basic && renderer.capabilities.maxTextures>=16 && renderer.capabilities.maxTextureSize>=4096;
  if(!available)return null;
  const far=new T.DirectionalLight(0xffffff,0);
  far.castShadow=true;far.shadow.mapSize.setScalar(2048);
  Object.assign(far.shadow.camera,{left:-56,right:56,bottom:-56,top:56,near:.5,far:168});
  far.shadow.camera.updateProjectionMatrix();
  Object.assign(far.shadow,{bias:-.00024,normalBias:.042,radius:1.38});
  scene.add(far,far.target);
  const chunk=T.ShaderChunk.lights_fragment_begin;
  const native=chunk.match(/directLight\.color \*= [^\n]*directionalShadowMap\[ i \][^\n]*/)?.[0];
  if(!native)throw Error('Three.js directional light hook missing');
  // Keep the original branch for portraits and all non-cascaded scenes.
  T.ShaderChunk.lights_fragment_begin=chunk.replace(native,`
      #if NUM_DIR_LIGHT_SHADOWS == 2
        #if UNROLLED_LOOP_INDEX == 0
          if(receiveShadow && directLight.visible){
            vec3 cs=vDirectionalShadowCoord[0].xyz/vDirectionalShadowCoord[0].w;
            float extent=max(max(abs(cs.x-.5),abs(cs.y-.5)),abs(cs.z-.5));
            float blend=smoothstep(.406,.491,extent);
            float a=1.,b=1.;
            if(blend<1.)a=getShadow(directionalShadowMap[0], directionalLightShadow.shadowMapSize, directionalLightShadow.shadowIntensity, directionalLightShadow.shadowBias, directionalLightShadow.shadowRadius, vDirectionalShadowCoord[0]);
            if(blend>0.){
              DirectionalLightShadow farSun=directionalLightShadows[1];
              b=getShadow(directionalShadowMap[1],farSun.shadowMapSize,farSun.shadowIntensity,farSun.shadowBias,farSun.shadowRadius,vDirectionalShadowCoord[1]);
            }
            directLight.color*=mix(a,b,blend);
          }
        #endif
      #else
        ${native}
      #endif`);
  const dir=new T.Vector3(),u=new T.Vector3(),v=new T.Vector3();
  function position(lamp,dist){
    const pitch=2*lamp.shadow.camera.right/lamp.shadow.mapSize.x;
    const point=lamp.target.position;
    for(const ax of [u,v]){
      const projection=point.dot(ax);
      point.addScaledVector(ax,Math.round(projection/pitch)*pitch-projection);
    }
    lamp.position.copy(point).addScaledVector(dir,dist);
  }
  return ()=>{
    dir.subVectors(key.position,key.target.position).normalize();
    u.set(dir.z,0,-dir.x).normalize();v.crossVectors(dir,u);
    far.target.position.copy(key.target.position);
    position(key,36);position(far,81);
  };
}
