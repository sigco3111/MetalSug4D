#pragma once
// Seamless 3D density field for sun shafts, fog and drifting cloud banks.
// Float interpolation happens once at load time. The GPU only needs one R8 lookup.
#include "wet_surface.hpp"
namespace gamegpt::cloud {
using namespace gamegpt::wet;
struct Axis {
    u32 cell,next;
    float blend;
};
inline Axis axis(u32 i, u32 size, u32 freq){
    float x=float(i*freq)/size;
    auto n=u32(x);
    return {n,(n+1)%freq,smooth(x-n)};
}
inline float slab(Axis a,Axis b,u32 seed){
    return mix(mix(hash(a.cell,b.cell,seed),hash(a.next,b.cell,seed),a.blend),
               mix(hash(a.cell,b.next,seed),hash(a.next,b.next,seed),a.blend),b.blend);
}
template<unsigned Size>
void fill(u8* density,u32 seed) {
    Axis table[5][Size];
    for(u32 layer=0;layer<5;layer++)for(u32 i=0;i<Size;i++)
        table[layer][i]=axis(i,Size,4u<<layer);
    for(u32 z=0;z<Size;z++)for(u32 y=0;y<Size;y++) for(u32 x=0;x<Size;x++){
        float f=0,weight=.477f;
        for(u32 j=0;j<5;j++){
            const Axis* layer=table[j];
            auto a=layer[x],b=layer[y],c=layer[z];
            auto k=seed+j*0x24924b93u;
            f+=weight*mix(slab(a,b,k+c.cell*99991u),slab(a,b,k+c.next*99991u),c.blend);
            weight*=.55f;
        }
        *density++=u8(255*sat((f-.48f)*1.87f+.5f));
    }
}
}
