"use client";
import React, { useId } from 'react';
export type Presence = 'ready'|'connecting'|'listening'|'reflecting'|'speaking'|'paused'|'error';
// Each facet is an independently movable part of a single, abstract face.
const half = [
 ['M180 58 151 68 132 93 173 89Z',0], ['M151 68 111 85 92 122 132 93Z',2],
 ['M132 93 92 122 117 145 154 119Z',1], ['M173 89 132 93 154 119 180 130Z',3],
 ['M92 122 72 160 91 195 117 145Z',4], ['M117 145 91 195 124 188 150 154Z',2],
 ['M154 119 117 145 150 154 180 140Z',0], ['M180 140 150 154 164 183 180 174Z',1],
 ['M150 154 124 188 145 216 164 183Z',3], ['M91 195 105 231 145 216 124 188Z',4],
 ['M105 231 122 264 150 249 145 216Z',2], ['M164 183 145 216 180 222 180 194Z',0],
 ['M145 216 150 249 180 237 180 222Z',1], ['M122 264 152 289 180 274 150 249Z',4],
 ['M150 249 180 274 180 237Z',3], ['M152 289 180 308 180 274Z',0],
 ['M110 78 78 100 63 142 86 121Z',4], ['M72 167 54 197 80 230 87 205Z',2],
 ['M103 247 91 259 126 296 139 296Z',3], ['M150 46 133 61 159 58 180 42Z',1],
] as const;
export function LiveAvatar({state, level=0}:{state:Presence;level?:number}){
 const uid=useId().replace(/[^a-zA-Z0-9_-]/g,''); const a=Math.max(0,Math.min(1,Number.isFinite(level)?level:0));
 const energy=(state==='speaking'||state==='listening')?a:0;
 const palette=[['#fff6d9','#ae98d0','#5c427e'],['#e9faff','#c1d9f6','#7663a9'],['#fff4d8','#d6a96e','#61416e'],['#e1d8ff','#9b80c5','#352653'],['#c9f1ed','#88a7d0','#352653']];
 return <svg className="me-avatar" viewBox="0 0 360 370" role="img" aria-label="Abstract crystalline Mirror Entity avatar" style={{'--energy':energy} as React.CSSProperties}>
 <defs>{palette.map((p,i)=><linearGradient key={i} id={`${uid}g${i}`} x1="0" y1="0" x2=".85" y2="1"><stop stopColor={p[0]}/><stop offset=".34" stopColor={p[1]}/><stop offset=".75" stopColor={p[2]}/><stop offset="1" stopColor={p[0]}/></linearGradient>)}<radialGradient id={`${uid}halo`}><stop stopColor="#c4a8ff" stopOpacity=".24"/><stop offset=".65" stopColor="#977bdc" stopOpacity=".08"/><stop offset="1" stopColor="#977bdc" stopOpacity="0"/></radialGradient><linearGradient id={`${uid}rim`}><stop stopColor="#d5b278" stopOpacity=".1"/><stop offset=".5" stopColor="#fff2cf"/><stop offset="1" stopColor="#b3a1f4" stopOpacity=".2"/></linearGradient></defs>
 <ellipse cx="180" cy="179" rx="169" ry="176" fill={`url(#${uid}halo)`}/>
 <g fill="none" stroke={`url(#${uid}rim)`}><ellipse cx="180" cy="178" rx="143" ry="164" strokeWidth=".8"/><path d="M43 120Q67 12 180 10T317 120 M44 246Q82 352 180 354T316 246" strokeWidth="1.2"/><path d="M180 14V34 M180 329V351 M22 178H39 M321 178H338" strokeWidth="1.3"/></g>
 {[false,true].map(right=><g key={String(right)} transform={right?'translate(360 0) scale(-1 1)':undefined}>{half.map(([d,c],i)=><g className="me-facet" key={i} style={{'--dx':`${-((i%4)+1)*1.8}px`,'--dy':`${((i%5)-2)*1.3}px`} as React.CSSProperties}><path d={d} fill={`url(#${uid}g${(c+(right?1:0))%5})`} stroke="#f7e9ff" strokeOpacity=".58" strokeWidth=".65" strokeLinejoin="round"/><path d={d} fill="none" stroke="#fff7db" strokeOpacity=".22" strokeWidth="2"/></g>)}</g>)}
 {/* Closed, gentle eyes; no human pupils or realistic skin. */}
 <g fill="none" stroke="#fff5dd" strokeWidth="2.4" strokeLinecap="round"><path d="M121 153 Q138 164 153 155"/><path d="M207 155 Q222 164 239 153"/></g>
 <path d="M180 174 171 203 180 207 189 203Z" fill={`url(#${uid}g0)`} stroke="#f8e5d0" strokeWidth=".6"/>
 <path className="me-mouth" d="M162 237 Q180 245 198 237 Q180 252 162 237Z" fill="#f9e6d0" opacity=".8"/>
 <g transform="translate(180 82)" fill="none" stroke="#fff2ce" strokeWidth="1.6"><path d="M-15 0 C-15 -12 -4 -12 0 0 C4 12 15 12 15 0 C15 -12 4 -12 0 0 C-4 12 -15 12 -15 0Z"/></g>
 <g fill="none" stroke={`url(#${uid}rim)`} strokeWidth="1"><path d="M128 324 Q180 346 232 324 M149 331 Q180 357 211 331"/></g>
 </svg>
}
