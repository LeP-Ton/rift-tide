'use strict';

// README 中的通行图只依赖场地数据，不改动各版复测报告的历史地图。
const {writeFileSync}=require('node:fs');
const {resolve}=require('node:path');
require('../src/port');

function chart() {
  const {scale,rooms,sites}=Port;
  const w=Port.width/scale,h=Port.height/scale;
  const sea='#0b1b28', ground='#708d98', attack='#59ffde', defense='#ff888b', gold='#ffda77';
  const svg=[
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-48 -64 ${w+96} ${h+128}" width="${w+96}" height="${h+128}">`,
    '<title>晴湾港 · 通行区域与双方出生点</title>',
    '<desc>北侧市政厅为守方出生地，南侧货运站为攻方出生地。左侧为 A 区，右侧为 B 区。深色区域无法通行。</desc>',
    '<g font-family="PingFang SC, Microsoft YaHei, sans-serif" text-anchor="middle" font-weight="600">'
  ];
  function rect(x,y,width,height,color,r=0) {
    svg.push(`<rect x="${x}" y="${y}" width="${width}" height="${height}" fill="${color}" rx="${r}"/>`);
  }
  function circle(p,r,color) {
    svg.push(`<circle cx="${p.x/scale}" cy="${p.y/scale}" r="${r/scale}" fill="${color}"/>`);
  }
  function text(x,y,label,size,color='#f2fafa') {
    svg.push(`<text x="${x}" y="${y}" fill="${color}" font-size="${size}">${label}</text>`);
  }
  rect(-48,-64,w+96,h+128,sea);
  // 和游戏雷达一样按角色中心收边。水域也参与碰撞，圆池不使用外接矩形。
  const pad=12;
  rect(pad/scale,pad/scale,w-2*pad/scale,h-2*pad/scale,ground);
  for (const [x,y,a,b] of Port.walls) rect((x-pad)/scale,(y-pad)/scale,(a+2*pad)/scale,(b+2*pad)/scale,sea);
  for (const p of Port.circles) circle(p,p.radius+pad,sea);
  text(165,20,'晴湾港',54);
  text(165,68,'角色通行图',28,attack);

  for (const site of sites) {
    circle(site,43,gold);
    text(site.x/scale,site.y/scale+10,site.name,30,sea);
  }
  // 文字放在室内空地上，避开圆池、内墙、钟芯和出生点。
  const offsets={hall:[0,50],freight:[-25,43],market:[58,-10],depot:[-48,-52],garden:[0,-83],tower:[0,-81]};
  for (const {id,title,box:[x,y,a,b]} of rooms) {
    const [dx,dy]=offsets[id] || [0,0];
    const cx=x+a/2+dx,cy=y+b/2+dy;
    const width=title.length*23+14;
    rect(cx-width/2,cy-18,width,36,'#173348',5);
    text(cx,cy+8,title,23);
  }
  for (const side of [true,false]) for (let i=0;i<5;i++) {
    const p=Port.spawn(side,i);
    circle(p,24,sea);
    circle(p,19,side?attack:defense);
  }
  const legend=[['可通行',ground],['进攻方出生',attack],['防守方出生',defense],['接入范围',gold]];
  for (const [i,[title,color]] of legend.entries()) {
    const y=h-110+40*i;
    rect(w-226,y-12,24,24,color,5);
    text(w-112,y+9,title,24);
  }
  return [...svg,'</g></svg>',''].join('\n');
}

if (require.main===module) writeFileSync(resolve(__dirname,'../docs/晴湾港通行图.svg'),chart());
module.exports=chart;
