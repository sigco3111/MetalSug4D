#pragma once
// Periodic value noise for packed, seamless road materials. No runtime dependencies.
namespace gamegpt::wet {
using u32=unsigned;
using u8=unsigned char;
inline float hash(u32 x,u32 y,u32 seed) {
    u32 v=x*0x92d68ca3u+y*0x5e6fb271u+seed;
    v^=v>>16; v*=0x7feb352du; v^=v>>15; v*=0x846ca68bu; v^=v>>16;
    return (v>>8)*(1.f/16777216.f);
}
inline float mix(float a,float b,float s){return a+(b-a)*s;}
inline float sat(float x){return x<0?0:x>1?1:x;}
inline float smooth(float x){return x*x*(3-2*x);}
inline float tile(float u,float v,u32 n,u32 seed) {
    float x=u*n,y=v*n; u32 i=u32(x),j=u32(y);
    float a=smooth(x-i),b=smooth(y-j);
    u32 p=(i+1)%n,q=(j+1)%n;
    return mix(mix(hash(i,j,seed),hash(p,j,seed),a),mix(hash(i,q,seed),hash(p,q,seed),a),b);
}
// RGBA = aggregate height, microfacet roughness, specular mask, water coverage.
inline void generate(u8 *out,u32 side,u32 seed) {
    for(u32 y=0;y<side;y++)for(u32 x=0;x<side;x++) {
        float u=float(x)/side,v=float(y)/side;
        float grain=hash(x,y,seed+10), grit=tile(u,v,173,seed+9);
        float bed=tile(u,v,5,seed)*.46f+tile(u,v,11,seed+1)*.27f+
            tile(u,v,22,seed+2)*.15f+tile(u,v,45,seed+3)*.08f+grit*.04f;
        float water=smooth(sat((.57f-bed)*7));
        float h=mix(bed*.31f+grain*.46f+grit*.23f,.42f+.04f*grit,water);
        *out++=u8(255*h); *out++=u8(255*mix(.34f+.38f*grain,.085f,water));
        *out++=u8(155+water*95); *out++=u8(water*255);
    }
}
}
