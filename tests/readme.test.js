'use strict';

const test=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync,existsSync}=require('node:fs');
const {resolve}=require('node:path');
const chart=require('../tools/harbor-chart');
require('../src/navigation');
require('../src/roles');

const root=resolve(__dirname,'..');
const readme=readFileSync(resolve(root,'README.md'),'utf8');

test('说明中的通行图与当前港区的门洞、圆池、出生点和目标位置同步',()=>{
  const file='docs/晴湾港通行图.svg';
  assert.ok(readme.includes(']('+file+')'));
  assert.ok(readFileSync(resolve(root,file),'utf8')===chart(),
    '请运行 node tools/harbor-chart.js 更新通行图，并复核 README 全景和实战截图');
});

test('说明中的图片、报告、站内链接和脚本有对应文件',()=>{
  for (const [,link] of readme.matchAll(/\]\(([^)]+)\)/g)) {
    if (link.startsWith('#')) {
      assert.ok(readme.includes('## '+link.slice(1)),link);
      continue;
    }
    const path=link.replace(/^https:\/\/lep-ton\.github\.io\/rift-tide\//,'');
    if (/^https?:/.test(path)) continue;
    const file=path==='' || path.endsWith('/') ? path+'index.html' : path.split(/[?#]/)[0];
    assert.ok(existsSync(resolve(root,file)),link);
  }
  for (const [,file] of readme.matchAll(/`node (tools\/[\w-]+\.js)/g)) {
    assert.ok(existsSync(resolve(root,file)),file);
  }
});

test('说明中的职业、被动、主动技和终结技与游戏图鉴一致',()=>{
  for (const {name,title,passive,skills} of Roles.roster) {
    const [a,b,ultimate]=skills.map(s=>s[0]);
    const row=[name,title,passive[0],a+'、'+b,ultimate].join(' | ');
    assert.ok(readme.includes('| '+row+' |'),name+' 的职业表需要更新');
  }
});
