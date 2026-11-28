const puppeteer=require('/tmp/opencode/node_modules/puppeteer-core');
(async()=>{
  const browser=await puppeteer.launch({executablePath:'/usr/bin/chromium',headless:'new',args:['--no-sandbox','--disable-gpu','--disable-dev-shm-usage']});
  const page=await browser.newPage();
  await page.goto('file:///home/drminus/medicitas/docs/poster-pediatrilink.html',{waitUntil:'networkidle0'});
  await page.emulateMediaType('print');
  const dims=await page.evaluate(()=>{
    const c=document.querySelector('.content');
    const r=document.querySelector('.refs');
    const cb=c.getBoundingClientRect(), rb=r.getBoundingClientRect();
    return {poster:[document.querySelector('.poster').clientWidth,document.querySelector('.poster').clientHeight], content:{client:c.clientHeight,scroll:c.scrollHeight}, gap:Math.round(cb.bottom-rb.bottom), body:document.body.scrollHeight};
  });
  console.log('dims',JSON.stringify(dims));
  await page.pdf({path:'/home/drminus/medicitas/docs/PediatriLink_Poster.pdf',width:'900mm',height:'1200mm',printBackground:true,preferCSSPageSize:true,margin:{top:0,right:0,bottom:0,left:0}});
  await browser.close();
})();
