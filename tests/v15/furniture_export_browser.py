"""Actual browser model/package regression; all provider and external requests intercepted."""
import os
from playwright.sync_api import sync_playwright
from workers_ai_transaction_browser import setup

def main():
    with sync_playwright() as p:
        b=p.webkit.launch() if os.getenv('ELKA_BROWSER')=='webkit' else p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH','/usr/bin/chromium'),args=['--disable-webgl'])
        relay,ctx,page=setup(b)
        result=page.evaluate("""async()=>{
          const E=ELKA,S=E.S,p=S.project=E.newProject();
          p.type='wardrobe';p.modules=[];
          const f=E.newFurniture('wardrobe');f.w12=E.W12.fromLegacy(f);
          const r=E.W12.apply(f.w12,[{op:'setSize',W:2605,H:2500,D:600}]);
          if(!r.ok)throw Error('fixture geometry rejected');
          f.w12=r.model;E.W12.syncLegacy(f,f.w12);p.furniture=[f];
          const panels=E.W12.panels(f.w12),price=E.total(p),files=E.Design.packageFiles(p);
          const raw=JSON.parse(files.files.find(x=>x.name==='project.json').data);
          const report=JSON.parse(files.files.find(x=>x.name==='cabinet-vision/conversion-report.json').data);
          const zip=E.Design.zip(files.files);
          const imported=E.Design.importFile('fixture.zip',await zip.arrayBuffer());
          const tampered=structuredClone(raw);tampered.furniturePieces[0].panelsMm[0].sx+=5;
          const missing=structuredClone(raw);delete missing.furniturePieces;
          const wrongMaterial=structuredClone(raw);wrongMaterial.furniturePieces[0].material='m-oak';
          const shuffled=structuredClone(raw);shuffled.furniturePieces[0].model=Object.fromEntries(Object.entries(shuffled.furniturePieces[0].model).reverse());
          const reopened=E.Design.open(imported.file);
          const first=raw.furniturePieces[0], rebuilt=reopened.furniture[0];
          return {price,panels:panels.length,exact:first.model.W===2605&&rebuilt.w12.W===2605,
              panelMatch:JSON.stringify(first.panelsMm)===JSON.stringify(panels)&&JSON.stringify(E.W12.panels(rebuilt.w12))===JSON.stringify(panels),
              packageOk:files.validation.ok&&files.consistency.ok&&imported.ok&&imported.consistency.ok,
              count:files.consistency.furniturePanels,defaultBuild:E.Design.build().furniturePieces?.length,
              tampered:E.Design.consistency(tampered),missing:E.Design.consistency(missing),wrongMaterial:E.Design.consistency(wrongMaterial),shuffled:E.Design.consistency(shuffled),
              nativeCVReady:report.readyToTest,orderRows:report.items.length,warning:report.job.some(x=>x.k==='furniture'&&x.status==='manual'),
              reopenedPrice:E.total(reopened)};
        }""")
        assert result['exact'] and result['panelMatch'] and result['packageOk'],result
        assert result['count']==result['panels'] and result['count']>0 and result['defaultBuild']==1,result
        assert not result['tampered']['ok'] and not result['missing']['ok'] and not result['wrongMaterial']['ok'] and result['shuffled']['ok'],result
        assert result['price']==result['reopenedPrice'] and not result['nativeCVReady'] and result['orderRows']==0 and result['warning'],result
        assert len(relay.requests)==0
        print('PASS exact 2605mm ZIP round-trip, preliminary panels',result['count'],', tampered/missing data detected; CV order remains unverified')
        ctx.close();b.close()
if __name__=='__main__':main()
