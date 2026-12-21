#include "../Engine/Render/cloud_volume.hpp"
#include "../Engine/Render/cloud_sheet.hpp"
#include "../Engine/Render/plume_field.hpp"
using gamegpt::wet::u8;
static u8 noise[64*64*64];
static u8 clouds[1024*512*4];
static u8 packed[64*64*64*4];
extern "C" u8* plume() {
    gamegpt::plume::field<64>(packed,noise);
    return packed;
}
extern "C" u8* weather(unsigned seed) {
    gamegpt::sky::sky_map(clouds,1024,512,seed);
    return clouds;
}
extern "C" u8* density(unsigned seed) {
    gamegpt::cloud::fill<64>(noise,seed);
    return noise;
}
