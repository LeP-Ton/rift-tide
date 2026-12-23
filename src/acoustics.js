'use strict';

(() => {
  const surfaces={
    wood:[148,610,.12],stone:[245,1180,.078],metal:[355,2050,.1],tile:[283,1530,.088]
  };
  function material(u,room) {
    if (room) return ['tile','metal','stone','wood'][Port.zoneAt(u,room)?.floor ?? room.floor];
    if (u.y>Port.dockY*Port.scale) return 'wood';
    return u.x>Port.width*.7?'metal':'stone';
  }

  // 只在用户打开声音时初始化。噪声取自独立序列，不消耗比赛随机数。
  class Acoustics {
    constructor(audio) {
      this.audio=audio;
      const noise=Arena.random(83719);
      const buffer=(seconds,decay)=>{
        const b=audio.createBuffer(1,Math.floor(audio.sampleRate*seconds),audio.sampleRate);
        const data=b.getChannelData(0);
        for (let i=0;i<data.length;i++) data[i]=(noise()*2-1)*(1-i/data.length)**decay;
        return b;
      };
      this.step=buffer(.13,2.6);
      this.balance=audio.createGain();
      this.balance.gain.value=.26;
      this.echo=audio.createConvolver();
      this.echo.buffer=buffer(.46,3.6);
      this.echo.connect(this.balance).connect(audio.destination);
      this.last=[];
    }
    output(u,field,room) {
      const audio=this.audio;
      const node=audio.createStereoPanner();
      node.pan.value=League.clamp((u.x-field.cx)*field.fit*field.zoom*1.8/field.w,-.84,.84);
      node.connect(audio.destination);
      if (room) node.connect(this.echo);
      return node;
    }
    footsteps(game,field,speed) {
      if (this.game!==game || this.round!==game.round) {
        this.game=game;
        this.round=game.round;
        this.last=[];
      }
      if (speed>2 || (game.phase!=='live' && game.phase!=='linked')) return;
      const audio=this.audio;
      for (const u of game.units) {
        if (!u.hp || u.quiet || !u.moving || game.time<(this.last[u.id]??0)) continue;
        this.last[u.id]=game.time+(u.evade>0 ? .235:.335)+u.id*.004;
        const room=Port.roomAt(u);
        const [low,high,life]=surfaces[material(u,room)];
        const focus=field.follow??0;
        const distance=Nav.dist(u,game.units[focus]);
        if (distance>780) continue;
        const volume=(u.id===focus ? .042:.015)*(1-distance/860);
        const out=this.output(u,field,room);
        const now=audio.currentTime;
        const thud=audio.createOscillator();
        thud.frequency.setValueAtTime(low,now);
        thud.frequency.exponentialRampToValueAtTime(low*.29,now+life);
        const grit=audio.createBufferSource(),filter=audio.createBiquadFilter();
        grit.buffer=this.step;
        filter.type='bandpass';
        filter.frequency.value=high;
        const gain=audio.createGain();
        gain.gain.setValueAtTime(.0001,now);
        gain.gain.linearRampToValueAtTime(volume,now+.004);
        gain.gain.exponentialRampToValueAtTime(.0001,now+life);
        gain.connect(out);
        grit.connect(filter).connect(gain);
        thud.connect(gain);
        grit.start(now);
        thud.start(now);
        thud.stop(now+life);
      }
    }
  }
  globalThis.Acoustics=Acoustics;
})();
