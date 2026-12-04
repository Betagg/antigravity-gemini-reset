import test from 'node:test';
import assert from 'node:assert/strict';
import { validatePrayerPost } from '../lib/prayer-posts.mjs';
const post = {id:'2115294885289009527',handle:'betaboxs',name:'Beta',avatarUrl:'https://pbs.twimg.com/profile_images/2088651669752127488/tkq6QMg5_bigger.jpg',text:'@_mohansolo Please reset Antigravity quota 🙏',postedAt:'2026-10-28T04:09:35.000Z',sourceUrl:'https://x.com/betaboxs/status/2115294885289009527'};
test('prayer feed accepts complete, source-attributed public prayers',()=>assert.ok(validatePrayerPost(post,Date.parse('2026-10-28T10:00:00Z'))));
test('prayer feed rejects unrelated posts, source spoofing and unsafe avatars',()=>{
 for(const change of [{text:'Visit my unrelated product'},{sourceUrl:'https://x.com.evil.test/betaboxs/status/2115294885289009527'},{avatarUrl:'http://localhost/private'},{avatarUrl:'https://user:pass@pbs.twimg.com/profile_images/a.jpg'},{postedAt:'not a date'},{postedAt:'2099-01-01T00:00:00Z'},{id:'123'},{text:'@_mohansolo'}, {handle:'another_user'}]) assert.equal(validatePrayerPost({...post,...change}),false);
});
