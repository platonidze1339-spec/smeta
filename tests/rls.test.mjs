import {PGlite} from '@electric-sql/pglite'
import fs from 'node:fs'
import test from 'node:test'
import assert from 'node:assert/strict'
test('Политика Supabase изолирует данные двух пользователей',async()=>{
 const sql=new PGlite()
 try{
 await sql.exec("create role anon;create role authenticated;create schema auth;create table auth.users(id uuid primary key);create function auth.uid() returns uuid language sql stable as $$ select current_setting('app.uid')::uuid $$;grant usage on schema auth to authenticated;")
 await sql.exec(fs.readFileSync('supabase/setup.sql','utf8'))
 const a='11111111-1111-4111-8111-111111111111',b='22222222-2222-4222-8222-222222222222'
 await sql.exec("insert into auth.users values ('"+a+"'),('"+b+"');set role authenticated;set app.uid='"+a+"';insert into public.smeta_workspace(payload) values ('{}');")
 assert.equal((await sql.query("select * from public.smeta_workspace")).rows.length,1)
 await sql.exec("set app.uid='"+b+"'")
 assert.equal((await sql.query("select * from public.smeta_workspace")).rows.length,0)
 assert.equal((await sql.query("update public.smeta_workspace set revision=2 returning revision")).rows.length,0)
 await assert.rejects(sql.exec("insert into public.smeta_workspace(user_id,payload) values ('"+a+"','{}')"))
 }finally{await sql.close()}
})
