const fs = require('node:fs');
const read = path => fs.readFileSync(path,'utf8');
const html = read('index.html')
  .replace('<link rel="stylesheet" href="style.css">',()=>'<style>'+read('style.css')+'</style>')
  .replace(/<script src="(summary|organize|plan|feedback|app)\.js"><\/script>/g,(_,name)=>'<script>'+read(name+'.js')+'</script>');
fs.writeFileSync(process.argv[2]||'Galpi.html',html);
