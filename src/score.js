// "Breakwater Express" • original 32-bar arcade march, E minor, 150 BPM.
// Each row lists sixteenth-note onsets, semitone offsets from E4 and gates.
// A / answer / bridge / reprise get different bass pickups and drum fills.
const lines=[
  [[0,0,3],[3,3,1],[4,5,2],[6,6,1],[7,7,3],[11,3,1],[12,0,2],[14,-2,1]],
  [[0,0,5],[6,-5,2],[9,-2,2],[12,0,2],[15,3,1]],
  [[0,5,3],[3,7,1],[4,10,2],[6,7,3],[10,5,2],[12,3,2],[14,0,1]],
  [[0,2,6],[7,-2,1],[8,2,3],[11,3,1],[12,2,2],[14,-2,1]],
  [[0,0,2],[3,3,1],[4,5,2],[6,6,1],[7,7,3],[10,10,2],[12,12,3]],
  [[0,10,3],[3,7,1],[4,5,3],[8,3,3],[11,5,1],[12,3,2],[14,0,2]],
  [[0,-2,3],[3,0,1],[4,2,4],[9,5,2],[12,7,2],[14,6,1]],
  [[0,7,4],[6,5,2],[8,3,2],[10,2,2],[12,-2,2],[15,-5,1]],
  [[0,3,4],[6,0,2],[8,3,2],[11,7,1],[12,5,3]],
  [[2,0,2],[4,2,3],[8,5,2],[10,3,1],[12,2,3]],
  [[0,-2,3],[3,0,1],[4,2,4],[8,-5,2],[10,-2,2],[12,0,3]],
  [[0,3,4],[6,2,2],[8,0,3],[11,-2,1],[12,-5,2],[14,-2,1]],
  [[0,5,5],[6,3,2],[8,0,2],[11,3,1],[12,5,3]],
  [[0,7,3],[4,10,3],[8,12,5],[14,10,1]],
  [[0,7,5],[6,5,2],[8,3,2],[10,2,2],[12,0,2],[14,-2,1]],
  [[0,-5,3],[4,-1,2],[6,2,2],[8,7,4],[12,5,1],[13,3,1],[14,2,1],[15,-2,1]]
];
const roots=[0,0,5,-5,0,-4,-2,-5, 0,0,5,-5,0,-4,-2,-5,
  -4,-2,3,0,5,3,-4,-5, 0,0,5,-5,0,-4,-2,-5];
export const subdivision=60/150/4;
export function score(beat,active,danger,play){
  const bar=(beat>>4)%32,n=beat&15,bridge=bar>=16&&bar<24,answer=(bar&8)!==0;
  const root=roots[bar],last=bar%4===3,fill=bar%8===7;
  // Slightly late offbeats and wide call-and-response brass section.
  const note=(tone,gain,key=0,pan=0,len=6,lag=0)=>play(tone,gain,key,pan,len*subdivision,lag+(n%2?.011:0));
  if([0,6,8,14].includes(n)||(n===10&&danger)||(n===3&&bar%2))note('kick',.201);
  if(n===4||n===12){note('snare',.141,0,-.12);note('clap',.064,0,.31,3,.012);}
  if(n===15||n===7&&bar%2||last&&n>=13)note('snare',last?.092:.042,n-13,.1);
  if(fill&&n>=10)note('tom',.127,7-(n-10)*3,(n-12)*.24);
  if(!(n%2))note(n===14&&bar%2?'open':'hat',n%4?.05:.038,bar%4,.38);
  if(!(bar%4)&&!n)note('crash',.078,0,-.32,11);
  if(danger&&n%4===1)note('hat',.029,5,-.3);
  const walking=bridge?[0,4,7,10,12,15]:[0,3,6,7,8,11,14];
  if(walking.includes(n))note('bass',.166,root+(n===7?10:n===6?7:n===11?12:n===14?7:n===15?2:0),-.06,n===0?3:1.56);
  if(active&&[0,3,6,10,12].includes(n)){
    const bass=root-12;
    note('guitar',.066,bass,-.46,n===12?3:1.4);
    note('guitar',.047,bass+7,.43,1.6,.005);
  }
  const melody=lines[bridge?8+bar%8:bar%8];
  for(const [tick,key,len] of melody)if(n===tick){
    note(bridge?'organ':'horn',bridge?.145:.119,key,-.1,len*.97);
    note('horn',.05,key-12,.21,len*.92,.013);
    if(answer||danger)note('reed',.046,key+(bridge?12:0),.33,len*.9,.021);
  }
  if(!bridge&&[2,10].includes(n)&&bar%2){
    note('horn',.049,root-5,-.39,1.56);
    note('reed',.043,root+(root===0?3:4),.48,1.45,.007);
  }
}

export function instruments(sample){
  const {sin,exp,PI}=Math,cycle=2*PI;
  // Short pitch bend followed by valve vibrato and a less bright sustain.
  sample('horn',1.42,t=>{
    const p=cycle*(329.628*t-.17*(1-exp(-153*t)))+.086*sin(t*34);
    const bright=.48+.52*exp(-7*t);
    return (sin(p)+bright*(.63*sin(2*p)+.43*sin(3*p)+.29*sin(4*p)+.2*sin(6*p)+.12*sin(7*p)))*(1-exp(-73*t))*exp(-1.38*t);
  });
  sample('reed',1.32,t=>{
    const p=cycle*330.61*t+.134*sin(32*t);
    return (sin(p)+.49*sin(3*p)+.26*sin(5*p)+.121*sin(7*p))*(1-exp(-47*t))*exp(-1.95*t);
  });
  sample('organ',1.29,t=>{
    const p=cycle*329.628*t;
    return (sin(p)+.45*sin(2*p)+.4*sin(3.009*p)+.3*sin(4*p)+.15*sin(6*p))*(1-exp(-146*t))*exp(-1.64*t);
  });
  sample('guitar',.69,(t,lo,mid)=>{
    const p=cycle*329.628*t+.176*sin(t*28);
    return (sin(p)+.47*sin(2.003*p)+.34*sin(p*3)+.24*sin(4.01*p)+.23*sin(7*p)+.13*sin(10.02*p))*2.2*exp(-9.7*t)+mid*.52*exp(-73*t);
  });
  sample('tom',.47,t=>sin(cycle*(115*t+1.6*(1-exp(-55*t))))*exp(-9*t));
  sample('clap',.26,(t,l,m,h)=>(h*.4+m)*(.29+Math.cos(396*t)*.6*exp(-38*t))*exp(-14*t));
  sample('open',.26,(t,l,m,h)=>(h+m*.24)*exp(-12*t));
  sample('crash',1.25,(t,l,m,h)=>(h*.84+m*.24+.18*sin(t*19605)+.19*sin(t*13893))*(1-exp(-130*t))*exp(-3.7*t));
}
