// Bake five independent, tileable volumes. World units are pixels at 1080p.
// Camera faces +z. Raising the camera for nearer layers reveals their tops.
#include <algorithm>
#include <cmath>
#include <cstdint>
#include <cstdio>
#include <random>
#include <vector>
using namespace std;
struct Color {
    float r,g,b;
    Color operator+(Color a) const {return {r+a.r,g+a.g,b+a.b};}
    Color operator*(float a) const {return {r*a,g*a,b*a};}
};
template<class T> T mix(T a,T b,float k) {return a*(1-k)+b*k;}
float sat(float x) {return clamp(x,0.f,1.f);}
float curve(float t) {return t*t*(3-2*t);}
constexpr int width=4096;
float field[64][64][64];
int mask;
float noise(float x,float y,float z) {
    int i=floorf(x), j=floorf(y), k=floorf(z);
    x=curve(x-i); y=curve(y-j); z=curve(z-k);
    auto row=[&](int j,int k) {
        auto p=field[k&63][j&63];
        return mix(p[i&mask],p[(i+1)&mask],x);
    };
    return mix(mix(row(j,k),row(j+1,k),y),mix(row(j,k+1),row(j+1,k+1),y),z);
}
struct Bank {
    int height;
    float tilt;
    Color deep, mid, sun, rim;
};
const Bank layers[]={
    {240,.06,{202,108,96},{248,147,97},{255,197,119},{255,232,167}},
    {360,.14,{100,64,92},{174,85,96},{255,155,93},{255,216,133}},
    {520,.24,{35,39,74},{95,62,104},{228,107,78},{255,192,103}},
    {660,.38,{9,22,52},{36,48,91},{129,67,98},{250,135,80}},
    {820,.48,{3,12,30},{13,26,57},{40,44,79},{135,70,93}}
};
// Absolute y is altitude above the bank floor. Each octave wraps after
// 4096 units, including the offsets used for the cast shadows.
float density(float x,float y,float z, int fine) {
    float c=1.f-abs(z)*.68f-y*1.32f;
    if(c< -1.22f) return 0;
    float f=noise(x,y,z);
    c+=f*.59f;
    if(c<-.62f) return 0;
    float a=.31f;
    for(int i=0;i<fine;++i) {
        x=x*2+7.3f; y=y*2+14.7f; z=z*2-6.1f;
        c+=a*noise(x,y,z);
        if(c < -1.28f*a) return 0;
        a*=.56f;
    }
    return sat(c*9.f);
}
struct Pixel {uint8_t r,g,b,a;};
uint8_t channel(float x){return uint8_t(clamp(x+.5f,0.f,255.f));}
void bake(int index) {
    mt19937 rng(7462+index*67);
    for(auto &plane:field)for(auto &row:plane)for(auto &v:row)v=rng()*(2.f/4294967296.f)-1.f;
    auto b=layers[index];
    int h=b.height;
    vector<Pixel> image(width*h);
    int periods[]={64,32,16,16,8};
    mask=periods[index]-1;
    #pragma omp parallel for schedule(dynamic,2)
    for(int j=0;j<h;++j)for(int i=0;i<width;++i) {
        float x=i*(periods[index]/float(width));
        float y=(1.f-j/float(h))*2.32f-.48f;
        // Integrate front to back. A short cone toward the light estimates
        // optical depth, with progressively coarser samples farther away.
        float trans=1;
        Color col{};
        float jitter=(((uint32_t(i*1973+j*9277)*2654435761u)>>16))/65536.f;
        for(float z=-1.95f+.011f*jitter;z<1.95f && trans>.005f;) {
            float alt=y-z*b.tilt;
            float d=density(x,alt,z,6);
            if(d<=0) {z+=.023f;continue;}
            float shadow=0;
            float step=.029f;
            for(int k=0;k<8;k++) {
                shadow+=density(x-step*.75f,alt+step*.58f,z+step,5-k/2)*step;
                step*=1.7f;
            }
            float light=expf(-shadow*6.8f);
            float sky=sat((alt+.24f)*.77f+light*.24f);
            Color ambient=mix(b.deep,b.mid,sky);
            Color value=mix(mix(ambient,b.sun,light),b.rim,light*light*light*light);
            float alpha=d*.31f;
            col=col+value*(alpha*trans);
            trans*=1-alpha;
            z+=.012f;
        }
        if(trans<1) {
            col=col*(1.f/(1.f-trans));
            image[j*width+i]={channel(col.r),channel(col.g),channel(col.b),channel((1-trans)*264)};
        }
    }
    char name[64];
    snprintf(name,sizeof(name),"bank%d.rgba",index);
    auto file=fopen(name,"wb");
    if(!file) exit(1);
    fwrite(image.data(),sizeof(Pixel),image.size(),file);fclose(file);
}
int main(){ for(int i=0;i<5;++i) bake(i); }
