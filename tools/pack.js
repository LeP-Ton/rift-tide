'use strict';

// 分发版将脚本、样式和两张美术图内联，复制到其他目录时不依赖项目结构。
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '..');
const read = file => fs.readFileSync(path.join(root,file),'utf8');
const png = name => 'data:image/png;base64,'+fs.readFileSync(path.join(root,'assets',name+'.png')).toString('base64');
const html = read('index.html')
  .replace('<link rel="stylesheet" href="style.css">',()=>'<style>'+read('style.css')+'</style>')
  .replace(/<script src="(src\/[a-z]+\.js)"><\/script>/g,(_,src)=>'<script>'+read(src)+'</script>')
  .replaceAll('assets/pilots.png',()=>png('pilots'))
  .replaceAll('assets/port.png',()=>png('port'));
if (/src="src\/|href="style.css"|assets\//.test(html)) throw Error('存在未打包的本地资源');
fs.mkdirSync(path.join(root,'dist'),{recursive:true});
const file = path.join(root,'dist','裂潮行动.html');
fs.writeFileSync(file,html);
console.log('已生成独立离线版',file);
