import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const context={window:{}};
for(const file of ['karakalpak','uzscript']){
 runInNewContext(readFileSync(new URL('../web/'+file+'.js',import.meta.url),'utf8'),context)
}
const {KAA,UZS}=context.window;
assert.equal(KAA.translate('Mahalla'),'Máhálle');
assert.equal(KAA.display('Nukus shahri · Qoraqalpogʻiston Respublikasi'),'Nókis qalası · Qaraqalpaqstan Respublikası');
assert.equal(KAA.display('Nukus tumani'),'Nókis rayonı');
assert.equal(KAA.display('Nukus MFY'),'Nukus MFY');
assert.equal(KAA.display('Nókis qalası'),'Nókis qalası');
for(const q of ['Nókis','Nokis','Nukus','Нөкис']){
 assert.ok(UZS.place('Nukus shahri').includes(UZS.fold(q)))
}
assert.equal(UZS.fold('Órnek Qızıl qum'),UZS.fold('Ornek Qizil qum'));
assert.equal(UZS.fold('Qońırat'),UZS.fold('Qonirat'));
assert.equal(UZS.convert('Nukus shahri','en'),'Nukus shahri');
