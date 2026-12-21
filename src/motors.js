// Motor recordings are synthesized once, then phase-continuous loops run on
// the audio clock. RPM and track contact change together, with different lag.
export function ordnance(sample){
  const {sin,exp,PI,abs,max}=Math, tau=2*PI;
  const slap=(t,d,decay)=>t<d?0:exp(-(t-d)*decay);
  for(let k=0;k<3;k++){
    sample('report'+k,.55,(t,lo,mid,hi)=>{
      const phase=tau*((121+k*7)*t+2.27*(1-exp(-112*t)));
      return (hi*1.82+mid*1.24)*exp(-137*t)+(lo*.82+sin(phase)*1.58)*exp(-34*t)
       +(mid*.67+lo*.31)*(exp(-19*t)+.47*slap(t,.063+.005*k,32)+.19*slap(t,.148,18));
    });
    sample('hmg'+k,.55,(t,lo,mid,hi)=>{
      const p=tau*((78+k*4)*t+1.96*(1-exp(-143*t)));
      return (mid+hi)*exp(-96*t)+(lo*1.25+sin(p)*1.38+.53*sin(p*1.83))*exp(-27*t)
       +(.34*mid+.14*lo)*(exp(-14*t)+.39*slap(t,.073,26)+.16*slap(t,.133,11))
       +(.33*hi+.17*sin(t*6247))*slap(t,.037,151);
    });
  }
  sample('mortar',1.71,(t,l,m,h)=>{
    const p=tau*(44*t+2.02*(1-exp(-76*t)));
    return (1.11*h+.71*m)*exp(-55*t)+(sin(p)*1.66+.62*sin(p*1.51)+.96*l)*exp(-9*t)
      +(.56*l+.15*m)*(.86*slap(t,.057,5.2)+.59*slap(t,.171,5.9)+.3*slap(t,.256,3.98));
  });
  sample('rubble',1.84,(t,l,m,h)=>{
    const s=slap(t,.143,33)+slap(t,.239,47)*.72+slap(t,.372,32)*.6+slap(t,.496,37)*.45+slap(t,.731,34)*.41;
    return (h*.19+m*.74+l*.51)*s+(m*.16+.57*l)*exp(-2.81*t)*(.5+.42*sin(35*t)*sin(51*t));
  });
  sample('tail',2.11,(t,l,m)=>{
    const p=tau*(31*t+3.9*(1-exp(-17*t)));
    return (.37*sin(p)+l*.78+m*.119)*(.88+.25*sin(t*48)+.36*sin(t*17))*(1-exp(-17*t))*exp(-2.66*t);
  });
  sample('diesel',2,(t,l,m)=>{
    const ph=tau*24*t+.17*sin(tau*4*t)+.17*sin(tau*2.5*t);
    const punch=(.33+.67*max(0,sin(ph))**3);
    return .39*sin(ph*2)+.31*sin(ph*3)+.18*sin(ph*5)+.15*sin(ph*7)+.14*sin(ph*1.5)
      +punch*(l*.56+m*.13)+.06*sin(tau*384*t+.52*sin(ph));
  },true);
  sample('tread',2,(t,l,m,h)=>{
    const i=Math.floor(t*12),a=(t*12)%1;
    const tone=sin(tau*(345+33*(i%4))*t)*.52+sin(t*6228)*.18;
    return (tone+l*.59+h*.42+m*.67)*(exp(-11*a)+.4*exp(-25*abs(a-.34)))+m*.03;
  },true);
  sample('rotor',2,(t,l,m)=>{
    const swish=(.21+.72*max(0,sin(tau*12*t))**2);
    return (l+.31*m+.38*sin(tau*72*t))*swish+.107*sin(tau*133*t);
  },true);
}
export function motorBank(ctx,samples,out){
  const make=name=>{
    const node=ctx.createBufferSource(),gain=ctx.createGain(),stereo=ctx.createStereoPanner();
    node.buffer=samples[name];node.loop=true;
    gain.gain.value=0;
    node.connect(gain).connect(stereo).connect(out);
    node.start();
    return (level,rate,pan)=>{
      const now=ctx.currentTime;
      gain.gain.setTargetAtTime(level,now,.083);
      if(level>0){
        node.playbackRate.setTargetAtTime(rate,now,name==='diesel'?.196:.091);
        stereo.pan.setTargetAtTime(pan,now,.136);
      }
    };
  };
  const engine=make('diesel'),shoes=make('tread'),heli=make('rotor');
  let last=-1;
  return b=>{
    if(!b){engine(0);shoes(0);heli(0);return;}
    if(ctx.currentTime-last<.035)return;
    last=ctx.currentTime;
    const hero=b.hero;
    let ground=null,air=null;
    for(const u of b.units){
      if(u.hp<=0||!['slug','tank','heli'].includes(u.kind))continue;
      const x=u.x-hero.x,z=u.z-hero.z,d=Math.hypot(x,z,u.y-hero.y);
      const source={d,m:u.move,pan:Math.max(-.74,Math.min(.74,(x*.38+z*.83)/(d+2)))};
      if(u.kind==='heli'){if(!air||air.d>d)air=source;}
      else if(!ground||ground.d>d)ground=source;
    }
    const drop=d=>Math.max(0,1-d/31)/(1+d*.117);
    if(ground){
      const {d,m,pan}=ground;
      engine(drop(d)*(.081+m*.061),.91+m*.68,pan);
      shoes(drop(d)*m*.116,.76+m*.55,pan);
    }else{engine(0);shoes(0);}
    if(air)heli(drop(air.d)*.099,.94+air.m*.14,air.pan);else heli(0);
  };
}
