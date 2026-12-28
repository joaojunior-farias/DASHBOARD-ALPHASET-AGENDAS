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

test('álbuns usam data do evento, busca brasileira e identidade da plataforma',async()=>{
  const {matchesAlbum,albumKey,releaseCountdown}=await import('../app/sports-model.ts');
  const rows=[{id:'old',segment:'sports',published:true,eventDate:'2026-11-01',title:'Antigo',featured:true,sortOrder:-10},{id:'new',segment:'sports',published:true,eventDate:'2026-12-27',title:'Simulação HYROX',city:'Barcarena',category:'Hyrox'}];
  assert.deepEqual(sportsEvents(rows,false).map(r=>r.id),['new','old']);
  assert.equal(matchesAlbum(rows[1],'simulacao',''),true);
  assert.equal(matchesAlbum(rows[1],'27/12/2026','2026-12-27'),true);
  assert.equal(matchesAlbum(rows[1],'','2026-12-26'),false);
  assert.equal(albumKey('https://banlek.com/album/2de664-x'),albumKey('https://esporte.alphasetstudio.com.br/album/2de664-y'));
  const now=Date.parse('2026-12-27T12:00:00Z');
  assert.equal(releaseCountdown('2026-12-28T13:02:03Z',now),'1d 01:02:03');
  assert.equal(releaseCountdown('2026-12-26T12:00:00Z',now),'');
});
