// Small uncompressed ZIP for the four mandatory parts of a single-sheet XLSX.
function zip(files){
 const enc=new TextEncoder(), entries=[], directory=[]
 let offset=0
 function bytes(...pairs){
   const out=new Uint8Array(pairs.reduce((n,[size])=>n+size,0))
   const view=new DataView(out.buffer)
   let pos=0
   for(const [size,value] of pairs){
     if(size===2)view.setUint16(pos,value,true)
     else view.setUint32(pos,value,true)
     pos+=size
   }
   return out
 }
 for(const [name,xml] of Object.entries(files)){
   const path=enc.encode(name),data=enc.encode(xml)
   let crc=-1
   for(const b of data){
     crc^=b
     for(let i=0;i<8;i++)crc=(crc>>>1)^((crc&1)?0xedb88320:0)
   }
   const fields=[[2,20],[2,0],[2,0],[2,0],[2,33],[4,~crc],[4,data.length],[4,data.length],[2,path.length],[2,0]]
   const local=bytes([4,0x04034b50],...fields)
   entries.push(local,path,data)
   directory.push(bytes([4,0x02014b50],[2,20],...fields,[2,0],[2,0],[2,0],[4,0],[4,offset]),path)
   offset+=local.length+path.length+data.length
 }
 const n=directory.length/2
 const end=bytes([4,0x06054b50],[2,0],[2,0],[2,n],[2,n],[4,directory.reduce((n,a)=>n+a.length,0)],[4,offset],[2,0])
 return new Blob([...entries,...directory,end],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'})
}
export function workbook({counts:c,trend,ranking},name){
 const rows=[['上海旅行指南','统计值'],['统计日（上海）',trend[6].date],['会员',c.members],['站内收藏',c.favorites],
   ['全部评价',c.reviews],['待审核',c.pending],['已公开',c.approved],['已隐藏',c.hidden],[],
   ['日期','新增会员'],...trend.map(t=>[t.date,t.n]),[],['景点','收藏人数'],...ranking.map(r=>[name(r.spot),r.n])]
 const escape=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
 const xml=rows.map(row=>'<row>'+row.map(v=>typeof v==='number'?'<c><v>'+v+'</v></c>':'<c t="inlineStr"><is><t>'+escape(v)+'</t></is></c>').join('')+'</row>').join('')
 const base='http://schemas.openxmlformats.org/',sheet=base+'spreadsheetml/2006/main',rel=base+'officeDocument/2006/relationships'
 const link=(type,target)=>`<Relationships xmlns="${base}package/2006/relationships"><Relationship Id="rId1" Type="${rel}/${type}" Target="${target}"/></Relationships>`
 return zip({
   '[Content_Types].xml':`<Types xmlns="${base}package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>`,
   '_rels/.rels':link('officeDocument','xl/workbook.xml'),
   'xl/workbook.xml':`<workbook xmlns="${sheet}" xmlns:r="${rel}"><sheets><sheet name="运营概览" sheetId="1" r:id="rId1"/></sheets></workbook>`,
   'xl/_rels/workbook.xml.rels':link('worksheet','worksheets/sheet1.xml'),
   'xl/worksheets/sheet1.xml':`<worksheet xmlns="${sheet}"><cols><col min="1" max="1" width="34" customWidth="1"/><col min="2" max="2" width="16" customWidth="1"/></cols><sheetData>${xml}</sheetData></worksheet>`
 })
}
