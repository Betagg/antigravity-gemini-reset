import test from 'node:test';
import assert from 'node:assert/strict';
import { browserPrayerIdentity, PRAYER_VISITOR_COOKIE } from '../lib/prayer-visitor.mjs';
const request=(cookie='',ip='192.0.2.1',protocol='https:')=>new Request(`${protocol}//reset.example/api/prayers`,{headers:{cookie,'cf-connecting-ip':ip}});
const cookieHeader=identity=>identity.setCookie.split(';')[0];

test('two browsers sharing an IP have independent signed daily counters',async()=>{
  const one=await browserPrayerIdentity(request(),'test-secret','2026-11-24');
  const two=await browserPrayerIdentity(request(),'test-secret','2026-11-24');
  assert.notEqual(one.hash,two.hash);
  assert.match(one.hash,/^[a-f0-9]{64}$/);
  assert.match(one.setCookie,new RegExp(`^${PRAYER_VISITOR_COOKIE}=`));
  assert.match(one.setCookie,/; HttpOnly; SameSite=Lax; Max-Age=31536000; Secure$/);
  const same=await browserPrayerIdentity(request(cookieHeader(one)),'test-secret','2026-11-24');
  assert.equal(same.hash,one.hash);assert.equal(same.setCookie,null);
  const switchedNetwork=await browserPrayerIdentity(request(cookieHeader(one),'192.0.2.2'),'test-secret','2026-11-24');
  assert.equal(switchedNetwork.hash,one.hash);
  const tomorrow=await browserPrayerIdentity(request(cookieHeader(one)),'test-secret','2026-11-25');
  assert.notEqual(tomorrow.hash,one.hash);assert.equal(tomorrow.setCookie,null);
});

test('forged, malformed and differently signed cookies cannot select a browser counter',async()=>{
  const original=await browserPrayerIdentity(request(),'test-secret','2026-11-24');
  const cookie=cookieHeader(original);
  for(const value of [`${PRAYER_VISITOR_COOKIE}=bad`,cookie.slice(0,-1)+(cookie.endsWith('0')?'1':'0'),`${PRAYER_VISITOR_COOKIE}=00000000-0000-0000-0000-000000000000.${'0'.repeat(64)}`]) {
    const result=await browserPrayerIdentity(request(value),'test-secret','2026-11-24');
    assert.notEqual(result.hash,original.hash);assert.ok(result.setCookie);
  }
  assert.ok((await browserPrayerIdentity(request(cookie),'rotated-secret','2026-11-24')).setCookie);
  assert.equal(await browserPrayerIdentity(request(),'','2026-11-24'),null);
  assert.ok(!(await browserPrayerIdentity(request('','192.0.2.1','http:'),'test-secret','2026-11-24')).setCookie.includes('; Secure'));
});
