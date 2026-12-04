import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { prayerSharePhase, prayerShareUrl } from '../lib/prayer-share.mjs';

test('share copy switches at exactly 48 hours, independent of UTC day changes',()=>{
  const at='2026-11-23T20:16:58.000Z', now=Date.parse(at);
  for(const elapsed of [0,3600000,24*3600000,48*3600000-1]) assert.equal(prayerSharePhase(at,now+elapsed),'thanks');
  for(const elapsed of [48*3600000,72*3600000]) assert.equal(prayerSharePhase(at,now+elapsed),'request');
  assert.equal(prayerSharePhase('invalid',now),'request');
  assert.equal(prayerSharePhase(at,now-1),'request');
});

test('every language has editable thank-you and request drafts with safely encoded text',()=>{
  const request=JSON.parse(readFileSync(new URL('../content/prayer-messages.json',import.meta.url)));
  const thanks=JSON.parse(readFileSync(new URL('../content/prayer-thanks.json',import.meta.url)));
  assert.deepEqual(Object.keys(thanks).sort(),Object.keys(request).sort());
  for(const lang of Object.keys(request)) for(const choices of [thanks[lang],request[lang]]) {
    assert.ok(choices.length>=4);
    for(const message of choices) {
      const url=new URL(prayerShareUrl(message));
      assert.equal(url.origin,'https://twitter.com');
      assert.equal(url.pathname,'/intent/tweet');
      assert.equal(url.searchParams.get('text'),message+'\n\n@Agy_Reset');
      assert.equal(url.searchParams.get('url'),'https://reset.example/');
    }
  }
  assert.equal(new URL(prayerShareUrl('感谢 & thanks #reset?')).searchParams.get('text'),'感谢 & thanks #reset?\n\n@Agy_Reset');
});
