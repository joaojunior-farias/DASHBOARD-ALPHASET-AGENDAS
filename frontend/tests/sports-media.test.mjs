import assert from 'node:assert/strict';
import test from 'node:test';
import {isWorkVideo,previewWorkItems,workDescription,updatedWorkDescription} from '../app/sports-media-model.ts';

test('mídias reconhecem links diretos de vídeo e preservam a apresentação personalizada',()=>{
  for(const url of ['https://example.com/slow.MP4?signature=test','https://example.com/slow.webm']) assert.equal(isWorkVideo(url),true);
  for(const url of ['http://example.com/slow.mp4','javascript:alert(1)','https://user:pass@example.com/slow.mp4','https://example.com/foto.jpg','https://example.com/player']) assert.equal(isWorkVideo(url),false);
  assert.equal(workDescription('Meu texto de cobertura.'),'Meu texto de cobertura.');
  assert.equal(workDescription(''),updatedWorkDescription);
});

test('prévia de trabalhos tem 15 posições e usa apenas publicações disponíveis e capas esportivas publicadas',()=>{
  const data={instagram:{posts:[{imageUrl:'https://example.com/instagram.jpg'}]},entries:[
    {published:true,segment:'sports',coverUrl:'https://example.com/corrida.jpg'},
    {published:false,segment:'sports',coverUrl:'https://example.com/rascunho.jpg'},
    {published:true,segment:'studio',coverUrl:'https://example.com/studio.jpg'}]};
  const items=previewWorkItems(data);
  assert.equal(items.length,15);
  assert.deepEqual([...new Set(items.map(item=>item.imageUrl))],['https://example.com/instagram.jpg','https://example.com/corrida.jpg','/capa-corrida.jpg']);
  assert.equal(previewWorkItems({entries:[]}).length,15);
  assert.equal(data.entries.length,3);
});
