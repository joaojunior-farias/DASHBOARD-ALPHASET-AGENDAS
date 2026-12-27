import assert from 'node:assert/strict';
import test from 'node:test';
import { sportsEvents, normalizeSearch, contactWhatsapp, instagramHandle } from '../app/sports-model.ts';

test('prévia acrescenta exemplos sem misturar Studio ou rascunhos',()=>{
  const rows=[{id:'real',segment:'sports',published:true},{id:'studio',segment:'studio',published:true},{id:'draft',segment:'sports',published:false}];
  assert.deepEqual(sportsEvents(rows,false).map(row=>row.id),['real']);
  const examples=sportsEvents(rows,true);
  assert.equal(examples.length,13); assert.equal(examples.filter(row=>row.demo).length,12);
  assert.equal(rows.length,3);
  assert.equal(normalizeSearch('Superação'),'superacao');
});

test('contato prepara somente nome, assunto e mensagem para WhatsApp',()=>{
  const url=new URL(contactWhatsapp('5591999999999',' João ','Parceria',' Quero conversar & planejar. '));
  assert.equal(url.origin,'https://wa.me');
  assert.equal(url.pathname,'/5591999999999');
  assert.equal(url.searchParams.get('text'),'Olá, Alpha Set!\n\nNome: João\nAssunto: Parceria\n\nQuero conversar & planejar.');
  assert.equal(instagramHandle('https://www.instagram.com/alphaset_oficial/'),'@alphaset_oficial');
});
