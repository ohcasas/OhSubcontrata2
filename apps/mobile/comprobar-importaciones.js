const ts=(()=>{const p=require('path');let d=process.cwd();for(let i=0;i<8;i++){try{return require(p.join(d,'node_modules','typescript'))}catch(e){}const u=p.dirname(d);if(u===d)break;d=u}throw new Error('No encuentro typescript en ninguna carpeta superior. Ejecuta: npm install --no-save typescript en la raiz del proyecto.')})();const fs=require('fs'),path=require('path');
function walk(d){return fs.readdirSync(d,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(path.join(d,e.name)):/\.tsx?$/.test(e.name)?[path.join(d,e.name)]:[])}
const files=walk('.');const info={};
for(const f of files){const sf=ts.createSourceFile(f,fs.readFileSync(f,'utf8'),99,true,f.endsWith('x')?4:3);const ex=new Set();let def=false;const imps=[];
sf.forEachChild(n=>{const mod=(n.modifiers||[]).map(m=>m.kind);const exp=mod.includes(ts.SyntaxKind.ExportKeyword);
 if(exp&&mod.includes(ts.SyntaxKind.DefaultKeyword))def=true;
 if(exp){if(n.name)ex.add(n.name.text);if(n.declarationList)n.declarationList.declarations.forEach(d=>d.name.text&&ex.add(d.name.text));}
 if(ts.isExportDeclaration(n)){if(n.exportClause&&n.exportClause.elements)n.exportClause.elements.forEach(e=>ex.add(e.name.text));else ex.add('*');}
 if(ts.isExportAssignment(n))def=true;
 if(ts.isImportDeclaration(n)&&n.moduleSpecifier.text.startsWith('.')){const c=n.importClause;const names=[];let d=false;if(c){if(c.name)d=true;if(c.namedBindings&&c.namedBindings.elements)c.namedBindings.elements.forEach(e=>{if(!c.isTypeOnly&&!e.isTypeOnly)names.push((e.propertyName||e.name).text)});}imps.push({m:n.moduleSpecifier.text,names,d});}});
info[path.resolve(f)]={ex,def,imps};}
function res(from,m){const b=path.resolve(path.dirname(from),m);for(const c of [b,b+'.ts',b+'.tsx',b+'/index.ts',b+'/index.tsx'])if(info[c])return c;return fs.existsSync(b)?'asset':null;}
let bad=0;for(const [f,i] of Object.entries(info))for(const im of i.imps){const r=res(f,im.m);if(!r&&/tokens$/.test(im.m))continue;if(!r){console.log('NO EXISTE',path.relative('.',f),im.m);bad++;continue}if(r==='asset')continue;const t=info[r];if(im.d&&!t.def){console.log('SIN DEFAULT',path.relative('.',f),im.m);bad++}for(const n of im.names)if(!t.ex.has(n)&&!t.ex.has('*')){console.log('SIN EXPORT',path.relative('.',f),im.m,n);bad++}}
console.log(bad===0?'TODO BIEN: no falta ningun archivo ni nombre importado.':'PROBLEMAS: '+bad+' (mandame estas lineas)');
