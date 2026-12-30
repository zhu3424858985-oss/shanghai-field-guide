// All dates use Shanghai civil days. Only aggregate saved, in-catalog favorites.
export async function dashboard(all,spots,now=Date.now()){
 const day=86400000, zone=8*3600000
 const first=Math.floor((now+zone)/day)*day-zone-6*day
 const [counts]=await all(`SELECT (SELECT count(*) FROM members) AS members,
   count(*) AS reviews, count(CASE WHEN status='pending' THEN 1 END) AS pending,
   count(CASE WHEN status='approved' THEN 1 END) AS approved,
   count(CASE WHEN status='hidden' THEN 1 END) AS hidden FROM reviews`)
 const daily=await all(`SELECT CAST((joined-?)/86400000 AS INTEGER) AS idx,count(*) AS n
   FROM members WHERE joined>=? AND joined<? GROUP BY idx`,first,first,first+7*day)
 const trend=Array.from({length:7},(_,i)=>({
   date:new Date(first+i*day+zone).toISOString().slice(0,10),
   n:daily.find(row=>row.idx===i)?.n||0
 }))
 const ids=JSON.stringify([...spots])
 const ranking=await all(`WITH saved AS (
   SELECT uid,json_extract(CASE WHEN json_valid(notebook) THEN notebook ELSE '{}' END,'$."shspots.fav"') AS fav FROM members
 ), lists AS (SELECT uid,CASE WHEN json_valid(fav) THEN fav ELSE '[]' END AS items FROM saved)
 SELECT j.value AS spot,count(DISTINCT uid) AS n
 FROM lists,json_each(items) AS j
 WHERE json_type(items)='array' AND j.type='text' AND j.value IN (SELECT value FROM json_each(?))
 GROUP BY j.value ORDER BY n DESC,j.value`,ids)
 return {counts:{...counts,favorites:ranking.reduce((sum,r)=>sum+r.n,0)},trend,ranking}
}
