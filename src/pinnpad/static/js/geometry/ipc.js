// SPDX-License-Identifier: MIT
// IPC land calculations and allowances. No DOM or application state.
const FIL={gull:{A:[.55,.45,.05],B:[.35,.35,.03],C:[.15,.25,.01]},gullf:{A:[.55,.45,.01],B:[.35,.35,-.02],C:[.15,.25,-.04]},
chip:{A:[.55,0,.05],B:[.35,0,0],C:[.15,0,-.05]},chips:{A:[.2,0,.05],B:[.1,0,0],C:[.05,0,-.05]},
molded:{A:[.25,.8,.01],B:[.15,.5,-.05],C:[.07,.2,-.1]},nolead:{A:[.4,0,-.04],B:[.3,0,-.04],C:[.2,0,-.04]}};
const CY={A:.5,B:.25,C:.1};
const rnd=(v,g=.01)=>Math.round(Math.round(v/g)*g*1e4)/1e4;
function lands(L,T,W,f){const F=.05,P=.025,[jt,jh,js]=f,CL=L[1]-L[0],CT=T[1]-T[0],CW=W[1]-W[0];
 const Smax=L[1]-2*T[0],Smin=L[0]-2*T[1],CSr=Math.sqrt(CL**2+2*CT**2),Smr=Smax-((Smax-Smin)-CSr)/2;
 return{Z:rnd(L[0]+2*jt+Math.hypot(CL,F,P),.05),G:rnd(Math.max(Smr-2*jh-Math.hypot(CSr,F,P),0),.05),X:rnd(W[0]+2*js+Math.hypot(CW,F,P))}}
