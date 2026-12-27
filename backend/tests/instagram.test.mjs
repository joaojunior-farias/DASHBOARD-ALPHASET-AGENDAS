import assert from 'node:assert/strict';
import test from 'node:test';
import { instagramFeed, instagramPosts } from '../dist/instagram.js';
import { parseVisualItems } from '../dist/site-model.js';

test('coleções validam imagens, links e identificação dos arquivos', () => {
  const row = {title:'Banner', imageUrl:'/capa-corrida.jpg', url:'https://example.com/', description:''};
  assert.equal(parseVisualItems(JSON.stringify([row])).length, 1);
  for (const imageUrl of ['javascript:alert(1)', 'http://localhost/image', '/api/site/imagem?id=' + '-'.repeat(36)]) {
    assert.equal(parseVisualItems(JSON.stringify([{...row,imageUrl}])), null);
  }
  assert.equal(parseVisualItems(JSON.stringify([row]), true), null);
  assert.equal(parseVisualItems(JSON.stringify([{...row,url:'https://www.instagram.com/p/abc/'}]),true).length,1);
  assert.equal(parseVisualItems(JSON.stringify(Array(13).fill(row))),null);
});

test('Instagram seleciona imagens e thumbnails válidas, em ordem recente', () => {
  const row = {id:'1',permalink:'https://www.instagram.com/p/a/',media_url:'https://cdn.example.com/image.jpg',timestamp:'2026-12-01'};
  const posts = instagramPosts({data:[row,{...row,id:'2',media_type:'VIDEO',thumbnail_url:'https://cdn.example.com/thumb.jpg',timestamp:'2026-12-02'}, {...row,id:'3',permalink:'https://evil.example/p/'}]});
  assert.deepEqual(posts.map(post=>post.id),['2','1']);
  assert.equal(posts[0].imageUrl,'https://cdn.example.com/thumb.jpg');
});

test('conexão do Instagram mantém credenciais no servidor e trata falhas', async () => {
  const previous = {...process.env};
  try {
    delete process.env.INSTAGRAM_LOGIN_MODE;
    delete process.env.INSTAGRAM_ACCESS_TOKEN; delete process.env.INSTAGRAM_ACCOUNT_ID;
    assert.equal((await instagramFeed()).status,'not_configured');
    process.env.INSTAGRAM_ACCESS_TOKEN='token-de-teste'; process.env.INSTAGRAM_ACCOUNT_ID='123456';
    let calls = 0;
    const fetcher = async (url, options) => {
      calls++; assert.equal(url.origin,'https://graph.facebook.com');
      assert.equal(url.pathname,'/v27.0/123456/media');
      assert.equal(url.searchParams.has('access_token'),false);
      assert.equal(options.headers.Authorization,'Bearer token-de-teste');
      return Response.json({data:[]});
    };
    const feed = await instagramFeed(fetcher);
    assert.equal(feed.status,'connected');
    assert.equal(JSON.stringify(feed).includes('token-de-teste'),false);
    await instagramFeed(fetcher); assert.equal(calls,1);
    process.env.INSTAGRAM_LOGIN_MODE='instagram';
    let legacyCalls=0;
    assert.equal((await instagramFeed(async (url,options)=>{
      legacyCalls++; assert.equal(url.origin,'https://graph.instagram.com');
      assert.equal(options.headers.Authorization,'Bearer token-de-teste');
      return Response.json({data:[]});
    })).status,'connected');
    assert.equal(legacyCalls,1);
    process.env.INSTAGRAM_LOGIN_MODE='https://outro.example';
    assert.equal((await instagramFeed(fetcher)).status,'error');
    assert.equal(calls,1);
    process.env.INSTAGRAM_LOGIN_MODE='unified';
    process.env.INSTAGRAM_ACCESS_TOKEN='outro-token-de-teste';
    assert.equal((await instagramFeed(async()=>{throw new Error('failure')})).status,'error');
    process.env.INSTAGRAM_ACCOUNT_ID='../../bad';
    assert.equal((await instagramFeed(fetcher)).status,'error');
  } finally {
    for(const key of ['INSTAGRAM_ACCESS_TOKEN','INSTAGRAM_ACCOUNT_ID','INSTAGRAM_API_VERSION','INSTAGRAM_LOGIN_MODE']) {
      if(previous[key]===undefined) delete process.env[key]; else process.env[key]=previous[key];
    }
  }
});
