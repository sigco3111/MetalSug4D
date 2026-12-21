# Assemblies are exported in joint space. Their grid layout in the .blend
# is only for editing. Each draws once per actor at runtime.
part("Casting")
h=Solid("Cast shell • flattened cheeks and neck",smooth=True)
sp=lambda x,e: math.copysign(abs(x)**e,x)
# Cross-sections measured along the gun axis. Narrow tail, wide cheek and
# shoulder rolled back into the gun bearing. Interpolate with cubic tangents.
sections=[(-1.155,.199,.225),(-1.092,.464,.385),(-.937,.659,.543),(-.732,.771,.638),
 (-.423,.885,.698),(-.108,.916,.702),(.242,.884,.686),(.515,.804,.635),
 (.721,.661,.541),(.81,.428,.394)]
def ring(row):
    x,w,d=row
    points=[]
    for i in range(48):
        a=tau*i/48
        wave=.0022*sin(9*a+x*25)+.0015*cos(13*a-x*43)
        points.append((x,1.89+(d+wave)*sp(cos(a),.77),(w+wave)*sp(sin(a),.77)))
    return points
rings=[]
for i in range(len(sections)-1):
    a,b,c,d=[Vector(sections[max(0,min(len(sections)-1,j))]) for j in (i-1,i,i+1,i+2)]
    for j in range(4):
        t=j/4
        rings.append(ring(.5*(2*b+(c-a)*t+(2*a-5*b+4*c-d)*t*t+(3*b-a-3*c+d)*t*t*t)))
rings.append(ring(sections[-1]))
h.rows(rings,olive)
for n,idx in enumerate([8,10,26]):
    x,w,d=sections[idx//4]
    x=rings[idx][0][0]
    if idx==10:w,d=.72,.601
    if idx==26:w,d=.854,.666
    h.rows([ring((x+j,w+r,d+r)) for j,r in [(-.024,.002),(-.018,.017),(.006,.022),(.015,.014),(.02,.002)]],dark if n==0 else olive2)
h.bake()
a=Solid("Port caps • side plates • weld seam",.006,3)
b=Solid("Coiled conduit • turret lifting eyes",smooth=True)
for s in (-1,1):
    def P(x,y,z):return (x,y,z*s)
    # Insulated grab rail and a double rib around each hydraulic port
    b.hose([P(x,y,z) for x,y,z in [(-.86,1.89,.72),(-.91,1.93,.76),(-.93,2.24,.69),(-.89,2.32,.67),(-.81,2.36,.66),(-.57,2.393,.69),(-.52,2.375,.63),(-.51,2.34,.52)]],.032,iron,12)
    for x,y,z in [(-.856,1.89,.715),(-.516,2.35,.56)]:
        a.rod(P(x,y,z-.083),P(x,y,z+.032),.062,dark)
        a.rod(P(x,y,z+.026),P(x,y,z+.051),.046,steel)
    for y in (1.77,2.053):
        for r,mat,z in [(.148,olive2,1.075),(.121,ox,1.09),(.084,steel,1.116),(.064,black,1.13)]:
            b.lathe(P(-.318,y,z-.025),P(-.318,y,z+.009),[(0,r-.01),(.18,r),(.83,r),(1,r-.006),(1,r-.017),(.14,r-.017)],mat,24)
    for j in range(8):
        t=-.96+.28*j
        a.rod(P(-.919,1.885+sp(sin(t),.77)*.548,sp(cos(t),.77)*.664),P(-.953,1.885+sp(sin(t),.77)*.548,sp(cos(t),.77)*.664),.023,steel,6)
    # Radio base and tapered spring wire.
    a.rod(P(-.66,2.54,.415),P(-.706,2.686,.428),.044,ox,12,.033)
    for j in range(6):
        a.rod(P(-.666-.0063*j,2.558+j*.02,.417+.0017*j),P(-.67-.0063*j,2.569+j*.02,.418+.0017*j),.048-j*.001,bronze,12)
    for i in (-1,1):
        b.hose([P(.12+i*.26+.097*cos(j*pi/8),2.50+.14*sin(j*pi/8),.335) for j in range(9)],.018,dark)
for z in (-.145,.145):
    a.box((-1.134,2.218,z),(.074,.189,.064),dark,(0,0,.23))
    a.rod((-1.166,2.302,z),(-1.19,2.302,z),.024,bronze,6)
# Cast rim around the inspection cover and a stamped central grille.
for r,mat in [(.376,olive2),(.29,iron)]:
    b.lathe((-1.202,1.919,0),(-1.268,1.919,0),[(0,r),(.78,r),(1,r-.011),(1,r-.028),(0,r-.028)],mat,36)
for i in range(6):
    y=1.74+.069*i
    a.box((-1.276,y,0),(.052,.026,.404-.022*abs(i-2)),olive,(0,0,.32))
for i in range(10):
    y=1.919+cos(tau*i/10)*.317
    z=sin(tau*i/10)*.317
    a.rod((-1.272,y,z),(-1.293,y,z),.022,steel,6)
for y in (2.19,2.28):
    a.box((-1.035,y,0),(.102,.074,.345),dark)
a.box((-1.083,2.253,0),(.044,.107,.296),olive2)
for s in (-1,1):
    a.rod((-1.117,2.25,s*.119),(-1.093,2.25,s*.119),.016,steel,6)
a.bake();b.bake()

part('Drive')
b=Solid("Double rotary • hollow fluted tubes",smooth=True)
a=Solid("Split retaining flanges • drive case",.004,2)
for s in (-1,1):
    ax=Vector((-.542,.816,s*.07)).normalized()
    end=Vector((-1.85,2.212,s*.71))
    def F(d,i=0,j=0):
        return end+ax*d+Vector((.833,.553,0))*i+Vector((0,0,s))*j
    b.lathe(F(-.84),F(-.475),[(0,.133),(.14,.187),(.72,.182),(.85,.194),(.92,.196),(1,.168)],dark)
    b.lathe(F(-.768),F(-.707),[(0,.191),(.14,.205),(.84,.205),(1,.191)],bronze)
    for j in range(6):
        i,k=.111*cos(tau*j/6),.111*sin(tau*j/6)
        b.lathe(F(-.51,i,k),F(0,i,k),[(0,.047),(.91,.047),(.925,.052),(.98,.052),(1,.049),(1,.036),(.97,.032),(.69,.032)],ox,14)
        b.rod(F(-.015,i,k),F(-.011,i,k),.0525,steel,14)
        b.rod(F(-.008,i,k),F(.0006,i,k),.034,black,14)
        b.lathe(F(-.008,i,k),F(.003,i,k),[(0,.049),(1,.049),(1,.034),(0,.034)],iron,14)
    for d in (-.422,-.138,-.087):
        b.lathe(F(d),F(d+.048),[(0,.172),(.12,.19),(.91,.19),(1,.178),(1,.149),(0,.149)],iron if d<-.1 else steel)
        for j in range(10):
            i,k=cos(tau*j/10),sin(tau*j/10)
            a.rod(F(d+.026,i*.184,k*.184), F(d+.026,i*.201,k*.201),.012,ox,6)
    # Recessed oil reservoir hoops and fill cap above each rear mudguard.
    for r,mat,hgt in [(.137,dark,.014),(.11,olive2,.034),(.085,iron,.045)]:
        a.rod((-.83,1.542,s*1.154),(-.83,1.56+hgt,s*1.154),r,mat,20)
    a.box((-.83,1.612,s*1.154),(.105,.028,.024),steel)
    for x in (-1.51,-1.13):
        b.hose([(x-.086*cos(j*pi/9),1.466+.134*sin(j*pi/9),s*1.152) for j in range(10)],.02,iron)
    for z in (.235,.39,.51):
        b.lathe((-1.666,.92,s*(z-.038)),(-1.666,.92,s*(z+.038)),[(0,.201),(.13,.223),(.92,.223),(1,.203)],olive2)
    a.box((-1.901,.81,.383*s),(.075,.223,.093),dark)
    a.rod((-1.966,.824,.383*s),(-1.927,.824,.383*s),.031,steel,6)
    for i in range(9):
        y=1.31+cos(tau*i/9)*.194
        x=-1.427+sin(tau*i/9)*.194
        a.rod((x,y,-.29),(x,y,.29),.018,ox,7)
    b.hose([(-1.637,1.26,s*.42),(-1.71,1.251,s*.491),(-1.75,1.16,s*.536),(-1.87,.714,s*.523),(-1.85,.62,s*.48),(-1.75,.55,s*.45)],.031,iron)
for i in range(12):
    z=-.286+i*.052
    a.box((-1.893,.925,z),(.032,.084,.033),ox)
a.bake();b.bake()

part('Feed',(0,2.65,2.1))
b=Solid("Linked rounds • necks • exposed copper",smooth=True)
a=Solid("Folded links and feed ramp",.0006,2)
for i,(x,y) in enumerate([(-.083,.015),(-.107,.014),(-.129,.004),(-.144,-.015),(-.15,-.038),(-.15,-.062),(-.145,-.085),(-.134,-.107)]):
    z=-.277+i*.0011
    b.lathe((x,y,z),(x,y,z-.109),[(0,.0105),(.018,.011),(.042,.011),(.057,.0092),(.079,.0092),(.083,.011),(.786,.0102),(.854,.0069),(.913,.0069),(1,.0067)],brass,20)
    b.lathe((x,y,z-.102),(x,y,z-.129),[(0,.0067),(.46,.0065),(.76,.0045),(1,.0014)],copper,18)
    b.rod((x,y,z+.0004),(x,y,z),.005,ox,16)
    b.rod((x,y,z+.0008),(x,y,z+.0004),.0043,steel,16)
    for j in (.017,.061):
        b.lathe((x,y,z-j),(x,y,z-j-.013),[(0,.011),(.15,.0125),(.88,.0125),(1,.011)],iron,16)
        if i: a.rod((x,y,z-j-.007),(lx,ly,z-j-.008),.007,ox,6)
    a.box((x-.0115,y,z-.045),(.003,.008,.058),ox)
    lx,ly=x,y
b.bake();a.bake()
part("Webbing", (1.9,.23,2.2))
a=Solid("Satchel flap • bellows • keeper straps",.006,3)
b=Solid("Edge piping • seams • snap fasteners",smooth=True)
for s in (-1,1):
    z=s*.085-.024
    a.box((-.346,1.081,z),(.081,.141,.14),saddle,(s*.035,0,-.057))
    a.box((-.38,1.127,z),(.034,.071,.138),khaki,(s*.031,0,-.1))
    a.box((-.398,1.093,z),(.015,.091,.034),leather)
    b.rod((-.412,1.069,z),(-.404,1.069,z),.009,bronze,12)
    b.hose([(-.394,1.12,z+.061*s),(-.399,1.103,z+.057*s),(-.399,1.097,z+.05*s),(-.399,1.095,z-.057*s)],.0029,leather,6)
    for j in range(8):
        b.rod((-.397,1.103,z-.051+j*.014),(-.397,1.103,z-.042+j*.014),.0014,cream,5)
    for i in (-1,1):
        b.rod((-.357,1.162,z+i*.019),(-.349,1.194,z+i*.019),.0042,bronze,7)
        b.rod((-.353-i*.004,1.178-i*.016,z-.019),(-.353-i*.004,1.178-i*.016,z+.019),.004,bronze,7)
    b.hose([(-.351,1.191,z),(-.337,1.252,z),(-.303,1.333,z),(-.239,1.388,z)],.012,leather,8)
    for j in range(7):
        v=z-.024
        p=1.212+j*.017
        b.rod((-.351+.006*j,p,v),(-.348+.006*j,p+.009,v),.0015,cream,5)
b.hose([(-.296,1.342,-.121),(-.31,1.371,-.095),(-.311,1.38,.066),(-.295,1.342,.079)],.011,saddle)
a.bake();b.bake()

part("Turbines")
a=Solid("Turbines • annular intakes and compressor blades",smooth=True)
b=Solid("Pylon skin • riveted reinforcement • vanes",.002,2)
for s in (-1,1):
    def C(x,y=.56,z=.377):return (x,y,s*z)
    a.lathe(C(.27),C(.452),[(0,.211),(.54,.206),(.93,.196),(1,.18),(1,.155),(.94,.147),(.1,.147)],olive,32)
    a.lathe(C(.391),C(.471),[(0,.052),(.48,.051),(.86,.038),(1,.015)],ox,18)
    for i in range(14):
        t=tau*i/14
        b.box(C(.417,.56+.097*sin(t),.377+.097*cos(t)),(.022,.015,.098),steel,(-t*s,.29,0))
    for j in range(3):
        x=-.46+.224*j
        a.lathe(C(x),C(x+.039),[(0,.213),(.21,.222),(.86,.222),(1,.215)],dark,24)
    for k in range(11):
        a.rod(C(-.71+.084*k,-.088,.539),C(-.71+.084*k,-.088,.557),.011,steel,6)
    for j in range(5):
        y,z=-.438+.079*sin(j*tau/5),.946+.079*cos(j*tau/5)
        a.lathe(C(.708,y,z),C(.77,y,z),[(0,.035),(.88,.035),(1,.033),(1,.023),(0,.023)],iron,12)
        a.rod(C(.754,y,z),C(.758,y,z),.022,black,12)
    b.box(C(-.04,-.282,1.166),(.433,.093,.074),dark)
    a.hose([C(-.61,-.428,.382),C(-.81,-.588,.462),C(-.84,-.813,.591),C(-.772,-.94,.616)],.016,iron)
    a.hose([C(-.193,.477,.546),C(-.21,.547,.568),C(-.26,.664,.535),C(-.43,.704,.519)],.021,ox)
a.bake();b.bake()
