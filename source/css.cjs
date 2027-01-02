// Compiles the site's own stylesheets with these pages' markup as an extra source. Nothing is written in the repo.
const fs=require('fs'),path=require('path');const R=(process.env.REPO??process.cwd())+'/',S=R+'liveworkspace/apps/site/';
const {createRequire}=require('module');const r=createRequire(S+'package.json');
const postcss=createRequire(r.resolve('@tailwindcss/postcss'))('postcss'),tw=r('@tailwindcss/postcss');
const dir=process.argv[2],out=process.argv[3];
const css=`@import './globals.css';@import './explorer/explorer.css';@source '${dir}';`;
postcss([tw({optimize:{minify:true}})]).process(css,{from:S+'app/design.css',to:out}).then(x=>{fs.writeFileSync(out,x.css);console.log(out,x.css.length)}).catch(e=>{console.error(e.message);process.exit(1)});
