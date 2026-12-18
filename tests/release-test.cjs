// Verify the public release can be copied to a repository subdirectory.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const root=path.join(__dirname,'..');
const read=f=>fs.readFileSync(path.join(root,f),'utf8');
const html=read('index.html'), css=read('styles.css'), readme=read('README.md');
function localAsset(ref){
  assert(!ref.startsWith('/')&&!/^[a-z]+:/i.test(ref),`Nonportable runtime URL: ${ref}`);
  const target=path.resolve(root,ref);
  assert(target.startsWith(root+path.sep),`Asset lives outside project: ${ref}`);
  assert(fs.statSync(target).isFile(),`Missing runtime asset: ${ref}`);
}
for(const match of html.matchAll(/\b(?:src|href)="([^"]+)"/g))localAsset(match[1]);
for(const match of css.matchAll(/url\(\s*['"]?([^'")]+)['"]?\s*\)/g))localAsset(match[1]);
assert(fs.existsSync(path.join(root,'.nojekyll')));
assert(fs.existsSync(path.join(root,'.github','workflows','tests.yml')));
assert(fs.existsSync(path.join(root,'QUESTION-SOURCES.md')));
assert(fs.existsSync(path.join(root,'CHANGELOG.md')));
assert(fs.existsSync(path.join(root,'assets','repository-cover.jpg')));
assert.match(html,/id="modal"[^>]+aria-labelledby="modalTitle"/);
assert.match(html,/meta name="description"/);
assert.match(html,/rel="icon"/);
assert.match(html,/rel="apple-touch-icon"/);
const ids=[...html.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1]);
assert.equal(ids.length,new Set(ids).size,'Duplicate static IDs');
assert.match(readme,/108 questions/);
assert.match(readme,/66 episodes/);
assert.equal(JSON.parse(read('package.json')).version,'1.4.0');
assert.match(html,/v1\.4\.0/);
console.log('PASS: repository files, relative runtime assets, release version, unique static IDs, metadata, icons and Pages configuration.');
