/* ---------- grove: what each day earned, for the forest (fun.js). Owner: lane J (trees). Pure: no DOM, so the tests
   load it as it is (tests/cbp-grove.test.ts).
   A day's level comes from the habit's own rules (HABIT.walk over HB_map, habit.js), so the trees and the heatmap above
   them never disagree:
     0  nothing: a missed day, and a rest day too (rest keeps the streak; it grows nothing)
     1  something: reviews, new cards, a test or some writing, but not the day's bar
     2  done: the day's bar met (reviews cleared and the essay written)
     3  done, with a test
   A month's fill is what its days earned over all its days (done 1, something .35), never capped: 20 good days of 31
   and 27 of 30 look different. Days still to come are null. ---------- */
(function(root){
  const W=[0,.35,1,1];
  const active=d=>!!d&&(+d.rv>0||+d.chars>0||+d.cards>0||!!d.test);
  function level(d,s){
    if(s&&s.st==='done')return s.deep?3:2;
    return active(d)?1:0;
  }
  const pad=n=>String(n).padStart(2,'0');
  // y, m (0–11); days: date -> Day (HB_map); states: date -> {st, deep} (HABIT.walk().days); today: 'YYYY-MM-DD'
  function month(y,m,days,states,today){
    const N=new Date(Date.UTC(y,m+1,0)).getUTCDate(),mk=y+'-'+pad(m+1),lv=[];
    let fill=0,done=0,some=0,deep=0;
    for(let i=1;i<=N;i++){
      const k=mk+'-'+pad(i);
      if(today&&k>today){lv.push(null);continue;}
      const v=level(days&&days[k],states&&states[k]);
      lv.push(v);fill+=W[v];
      if(v>=2)done++;if(v===1)some++;if(v===3)deep++;
    }
    return {y,m,mk,N,lv,fill:fill/N,done,some,deep,active:done+some};
  }
  root.GROVE={level,month,W};
})(typeof window!=='undefined'?window:globalThis);
