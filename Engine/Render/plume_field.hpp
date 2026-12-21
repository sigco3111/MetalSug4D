#pragma once
#include "cloud_volume.hpp"

// Pack independent scales of turbulence in a single seamless 3D lookup.
// A padded edge is unnecessary when all three sampler axes wrap.
namespace gamegpt::plume {
using wet::u8;
using wet::u32;
template <unsigned N>
void field(u8 *dst, const u8 *base) {
    static_assert(N && !(N & (N-1)), "Power of two volume required");
    auto tap=[&](int x,int y,int z)->int {
        return base[((z&(N-1))*N+(y&(N-1)))*N+(x&(N-1))];
    };
    for (unsigned z=0; z<N; ++z) for (unsigned y=0; y<N; ++y) for (unsigned x=0; x<N; ++x) {
        int n=tap(x,y,z);
        int f=tap(3*z+17,3*x+11,3*y);
        int g=tap(y+29,z+19,x+31);
        // Increasing in the direction of the key light.
        int slope=(tap(x+1,y+2,z+1)-tap(x-1,y-2,z-1));
        *dst++=u8((5*n+2*f+g)/8);
        *dst++=u8(g);
        *dst++=u8(127+slope/2);
        *dst++=u8(f);
    }
}
}
