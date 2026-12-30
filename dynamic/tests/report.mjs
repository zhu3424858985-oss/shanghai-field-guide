import {workbook} from '../public/assets/report.mjs'
import assert from 'node:assert/strict'
const x=workbook({counts:{members:12,reviews:5,pending:2,approved:3,hidden:0,favorites:8},trend:Array.from({length:7},(_,i)=>({date:'2026-12-'+(24+i),n:i})),ranking:[{spot:'bund',n:8}],nickname:'private'},()=> '外滩 & 浦江')
const data=Buffer.from(await x.arrayBuffer())
assert.ok(!data.includes('private'))
assert.ok(data.includes('外滩 &amp; 浦江'))
if(process.argv.includes('--stdout'))process.stdout.write(data)
