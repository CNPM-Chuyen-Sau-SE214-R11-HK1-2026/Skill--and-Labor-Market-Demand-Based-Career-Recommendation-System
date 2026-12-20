// Run with Playwright on NODE_PATH and isolated scripts/uc-mail.yml stack.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const crypto=require('node:crypto');
const origin=process.env.UC_DEFAULT_STACK ? 'http://localhost:3000' : 'http://localhost:13000';
const api=process.env.UC_DEFAULT_STACK ? 'http://localhost:8080/api/v1' : 'http://localhost:18080/api/v1';
const email=crypto.randomUUID()+'@audit.invalid';
const pass=crypto.randomUUID(), next=crypto.randomUUID();
async function mail(previous, recipient=email) {
  for(let i=0;i<20;i++){
    const inbox='http://localhost:18025/api/v1/';
    const list=await (await fetch(inbox+'messages')).json();
    const item=list.messages.find(m=>m.To[0].Address===recipient && m.ID!==previous);
    if(item) {
      const body=await (await fetch(inbox+'message/'+item.ID)).json();
      return [item.ID,body.Text.match(/[0-9]{8}/)[0]];
    }
    await new Promise(r=>setTimeout(r,250));
  }
  throw Error('No test message');
}
async function main(){
  const browser=await chromium.launch({channel:'chrome'});
  try {
    const p=await browser.newPage({viewport:{width:375,height:812}});
    p.setDefaultTimeout(25000);
    p.on('response',r=>{
      if(r.request().method()==='POST') console.log(new URL(r.url()).pathname,r.status());
    });
    async function checkLayout() {
      for (const width of [375,768,1366]) {
        await p.setViewportSize({width,height:812});
        assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),
          'Horizontal overflow at '+width+' on '+new URL(p.url()).pathname);
      }
      await p.setViewportSize({width:375,height:812});
    }
    const go=route=>p.goto(origin+route);
    const submit=()=>p.locator('button[type=submit]').first().click();
    const fill=(type,value)=>p.locator('input[type='+type+']').first().fill(value);
    const post=(url,data)=>p.request.post(api+'/auth/'+url,{data});
    const login=async password=>{
      await go('/login');
      await fill('email',email);
      await fill('password',password);
      await submit();
      await p.waitForURL('**/dashboard');
    };
    await go('/register');
    await fill('text','Audit Test');
    await fill('email',email);
    for(const field of await p.locator('input[type=password]').all()) await field.fill(pass);
    await submit();
    await p.waitForURL('**/verify');
    const [id,code]=await mail();
    const registeredAt=Date.now();
    await checkLayout();
    assert.equal((await post('login',{email,password:pass})).status(),403);
    assert.equal((await post('confirm',{email,code:'00000000',reset:false})).status(),400);
    await p.locator('[name=code]').fill(code);
    await submit();
    await p.getByText('Email đã được xác minh').waitFor();
    assert.equal((await post('confirm',{email,code,reset:false})).status(),400);
    await login(pass);
    console.log('UC02 OK');
    const token=await p.evaluate(()=>localStorage.getItem('token'));
    const headers={Authorization:'Bearer '+token};
    await go('/profile');
    const pdf=await p.pdf();
    const [chooser]=await Promise.all([p.waitForEvent('filechooser'),p.getByRole('button',{name:'Chọn tệp PDF'}).click()]);
    await chooser.setFiles({name:'CV Ứng viên.pdf',mimeType:'application/pdf',buffer:pdf});
    await p.getByText('Tải CV lên',{exact:true}).click();
    await p.getByText('Tải CV lên thành công.').waitFor();
    await p.reload();
    const link=p.getByText('Xem CV đã tải lên',{exact:false});
    await link.waitFor();
    await p.getByText('CV Ứng viên.pdf',{exact:true}).waitFor();
    await p.locator('#cv-heading + p + div time').waitFor();
    await checkLayout();
    assert.equal(await link.evaluate(async a=>(await (await fetch(a.href)).blob()).size),pdf.length);
    const [preview]=await Promise.all([p.waitForEvent('popup'),link.click()]);
    await preview.waitForLoadState();
    await preview.close();
    await p.bringToFront();
    assert.equal((await p.request.put(api+'/profile/cv',{headers:{...headers,'Content-Type':'application/pdf'},data:'invalid'})).status(),400);
    assert.equal((await p.request.put(api+'/profile/cv',{headers:{...headers,'Content-Type':'application/pdf'},data:Buffer.alloc(5242881)})).status(),413);
    const malformed=Buffer.from('%PDF-1.7\nstartxref\n0\n%%EOF');
    await p.locator('#cv-file').setInputFiles({name:'broken.pdf',mimeType:'application/pdf',buffer:malformed});
    await p.getByText('Thay CV',{exact:true}).click();
    await p.getByText(/Không thể lưu CV/).waitFor();
    const saved=await p.request.get(api+'/profile/cv',{headers});
    assert.ok((await saved.body()).equals(pdf));
    const other=crypto.randomUUID()+'@audit.invalid';
    assert.equal((await post('register',{email:other,password:pass,fullName:'Second Test'})).status(),201);
    const [,otherCode]=await mail(null,other);
    assert.equal((await post('confirm',{email:other,code:otherCode,reset:true,password:next})).status(),400);
    assert.ok((await post('confirm',{email:other,code:otherCode,reset:false})).ok());
    const second=await (await post('login',{email:other,password:pass})).json();
    assert.equal((await p.request.get(api+'/profile/cv',{headers:{Authorization:'Bearer '+second.accessToken}})).status(),204);
    console.log('UC09 OK');
    await p.locator('button[aria-controls="career-account"]').click();
    await p.getByText('Đăng xuất').click();
    await p.waitForURL('**/login');
    await p.getByText('Quên mật khẩu?').click();
    await p.waitForURL('**/forgot-password');
    // Registration and password reset share the account cooldown.
    await new Promise(resolve=>setTimeout(resolve,Math.max(0,65000-(Date.now()-registeredAt))));
    await fill('email',email);
    await submit();
    await p.locator('[name=code]').waitFor({timeout:18000}).catch(async e=>{
      console.log(await p.locator('main').innerText(),await p.locator('input').first().evaluate(i=>i.validity.valid));
      throw e;
    });
    console.log('Reset form ready');
    const [,resetCode]=await mail(id);
    await checkLayout();
    await p.locator('[name=code]').fill(resetCode);
    for(const field of await p.locator('input[type=password]').all()) await field.fill(next);
    await submit();
    await p.getByText('Đã đổi mật khẩu').waitFor();
    assert.equal((await post('login',{email,password:pass})).status(),401);
    assert.equal((await p.request.get(api+'/profile/cv',{headers})).status(),401);
    assert.equal((await post('confirm',{email,reset:true,code:resetCode,password:pass})).status(),400);
    await login(next);
    console.log('UC05 OK');
    const locked=crypto.randomUUID()+'@audit.invalid';
    assert.equal((await post('register',{email:locked,password:pass,fullName:'Limit Test'})).status(),201);
    const [,valid]=await mail(null,locked);
    for (let i=0;i<5;i++) {
      assert.equal((await post('confirm',{email:locked,reset:false,code:'00000000'})).status(),400);
    }
    assert.equal((await post('confirm',{email:locked,reset:false,code:valid})).status(),400);
    assert.equal((await post('login',{email:locked,password:pass})).status(),403);
    console.log('Five incorrect codes block verification OK');
  } finally {await browser.close();}
}
main().catch(e=>{console.error(e.message.split('Call log')[0]);process.exitCode=1});
