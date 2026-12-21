#pragma once
#include "wet_surface.hpp"
// Seamless multi-octave erosion and directional light mask for a cloud layer.
// Samples repeat across the equirectangular seam. Output in linear RGBA8.
namespace gamegpt::sky {
using namespace gamegpt::wet;
inline float field(float u, float v, u32 seed) {
    // The directional derivative samples just past the last row/column.
    // Wrap the lower corner too, before tile() computes its lattice hash.
    if(u>=1.f) u-=float(u32(u));
    if(v>=1.f) v-=float(u32(v));
    float sum=0.f, a=.405f;
    for(u32 i=0;i<7;++i) {
        sum+=a*tile(u,v,4u<<i,seed+i*1231);
        a*=.602f;
    }
    return sum;
}
inline void sky_map(u8* dest,u32 w,u32 h,u32 seed) {
    for(u32 y=0;y<h;y++) for(u32 x=0;x<w;x++){
        float v=float(y)/h, u=float(x)/w;
        float d=field(u,v,seed);
        float cloud=smooth(sat((d-.32f)*3.75f));
        float valley=field(u+.002f,v+.012f,seed)-d;
        float light=sat(.58f+(d-.52f)*1.86f-valley*3.5f);
        *dest++=u8(255*cloud); *dest++=u8(255*light);
        *dest++=u8(255*sat(d)); *dest++=255;
    }
}
}
