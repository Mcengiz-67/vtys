<script setup lang="ts">
import { nextTick,onBeforeUnmount,onMounted,ref,watch } from 'vue'
import L from 'leaflet'
import type { LatLngBounds,Map as LeafletMap,LayerGroup } from 'leaflet'
import 'leaflet/dist/leaflet.css'
type Marker={id:string;title:string;latitude:number;longitude:number;locationLabel?:string;approximate?:boolean;number?:number}
type Point={latitude:number;longitude:number}
const props=defineProps<{markers:Marker[];line?:Point[];segments?:{points:Point[]}[];center?:[number,number];area?:[number,number][];zoom?:number;interactive?:boolean}>()
const emit=defineEmits<{bounds:[Record<string,number>];select:[string]}>()
const host=ref<HTMLElement>()
let map:LeafletMap|undefined,layer:LayerGroup|undefined
const alidadeSmooth='https://tiles.stadiamaps.com/tiles/alidade_smooth/{z}/{x}/{y}{r}.png'
const tile=import.meta.env.VITE_MAP_TILE_URL||alidadeSmooth
const stadia=tile.split('?')[0]===alidadeSmooth
const openStreetMap='&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a> contributors'
const stadiaAttribution=[
 '&copy; <a href="https://stadiamaps.com/attribution/" target="_blank" rel="noopener noreferrer">Stadia Maps</a>',
 '&copy; <a href="https://openmaptiles.org/" target="_blank" rel="noopener noreferrer">OpenMapTiles</a>',
 openStreetMap,
].join(' ')
const attribution=import.meta.env.VITE_MAP_ATTRIBUTION||(stadia?stadiaAttribution:openStreetMap)
function redraw(){
 if(!map||!layer)return
 layer.clearLayers()
 const grouped=new Map<string,Marker[]>()
 for(const marker of props.markers){
  const key=`${marker.latitude}:${marker.longitude}:${Boolean(marker.approximate)}`
  const group=grouped.get(key)??[]
  group.push(marker);grouped.set(key,group)
 }
 for(const group of grouped.values()){
  const first=group[0]!
  const summary=group.length===1?first.title:`${first.locationLabel??'Bu konumda'} · ${group.length} etkinlik`
  const label=document.createElement('span');label.textContent=summary
  const badge=document.createElement('span');badge.textContent=group.length>1?String(group.length):first.number?.toString()??''
  const pin=L.marker([first.latitude,first.longitude],{title:summary,alt:summary,
   icon:L.divIcon({html:badge,className:`city-pin${first.approximate?' approximate':''}`,iconSize:[28,28]})})
   .bindTooltip(label).addTo(layer)
  if(!props.interactive)continue
  const popup=document.createElement('div')
  const heading=document.createElement('strong');heading.textContent=first.locationLabel??summary;popup.append(heading)
  if(first.approximate){const note=document.createElement('p');note.textContent='Yaklaşık konum';popup.append(note)}
  const list=document.createElement('ul')
  for(const event of group){
   const item=document.createElement('li'),link=document.createElement('a')
   link.textContent=event.title;link.href='/etkinlik/'+event.id
   link.addEventListener('click',ev=>{
    if(ev.metaKey||ev.ctrlKey||ev.shiftKey||ev.altKey)return
    ev.preventDefault();emit('select',event.id)
   })
   item.append(link);list.append(item)
  }
  popup.append(list);pin.bindPopup(popup,{maxHeight:265})
 }
 const lines=props.segments?.length?props.segments.map(segment=>segment.points):props.line?.length?[props.line]:[]
 for(const points of lines)L.polyline(points.map(p=>[p.latitude,p.longitude]),{className:'map-route-line',weight:5}).addTo(layer)
 const visible=[...props.markers,...lines.flat()]
 if(!props.interactive&&visible.length)map.fitBounds(L.latLngBounds(visible.map(p=>[p.latitude,p.longitude])),{padding:[24,24],maxZoom:14,animate:false})
}
function viewport(bounds:LatLngBounds){emit('bounds',{south:Math.max(-90,bounds.getSouth()),north:Math.min(90,bounds.getNorth()),west:Math.max(-180,bounds.getWest()),east:Math.min(180,bounds.getEast())})}
function focus(){
 if(!map)return
 if(props.area&&props.area.length>1)map.fitBounds(props.area,{padding:[34,34],maxZoom:11,animate:false})
 else if(props.center)map.setView(props.center,props.zoom??12,{animate:false})
 else if(props.interactive)map.fitBounds([[35.8,25.5],[42.2,45]],{padding:[8,8],maxZoom:7,animate:false})
 if(props.interactive)viewport(map.getBounds())
}
onMounted(async()=>{
 await nextTick()
 if(!host.value)return
 map=L.map(host.value,{scrollWheelZoom:false}).setView(props.center??[38.62,27.43],11)
 layer=L.layerGroup().addTo(map)
 map.on('moveend',()=>{if(map&&props.interactive)viewport(map.getBounds())})
 redraw()
 focus()
 L.tileLayer(tile,{maxZoom:stadia?20:19,attribution}).addTo(map)
})
watch(()=>[props.markers,props.line,props.segments],redraw,{deep:true})
watch(()=>[props.center,props.area,props.zoom],focus)
onBeforeUnmount(()=>{
 const instance=map
 map=undefined;layer=undefined
 instance?.stop().remove()
})
</script>
<template><div ref="host" class="map-panel" role="region" aria-label="Etkinlik haritası"></div></template>
<style scoped>
.map-panel {
  height: clamp(320px, 55vh, 570px);
  border: 1px solid var(--line);
  border-radius: var(--radius);
  position: relative;
  z-index: 0;
}
.map-panel :deep(.city-pin) {
  display: grid;
  place-items: center;
  background: #103d29;
  color: #fff;
  font-weight: 700;
  border: 2px solid #fff;
  border-radius: 50%;
  box-shadow: 0 1px 4px #183a30;
}
.map-panel :deep(.city-pin.approximate) { border-style: dashed; }
.map-panel :deep(.leaflet-popup-content ul) { padding-inline-start: 1rem; }
.map-panel :deep(.leaflet-popup-content li+li) { margin-block-start: .45rem; }
.map-panel :deep(.map-route-line) { stroke: var(--accent); }
</style>
