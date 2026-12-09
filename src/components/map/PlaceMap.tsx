import { ComponentType, Ref, useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { WebView as RNWebView } from 'react-native-webview';
import { LEAFLET_CSS, LEAFLET_JS, MAPLIBRE_CSS, MAPLIBRE_JS, MAPLIBRE_LEAFLET_JS } from './leafletAssets';
import { colors, radius as r } from '../../theme';
import { t } from '../../i18n';

// The library's combined iOS/Android/Windows prop types collapse to `never`
// with this TypeScript version, so the component is typed here by hand.
type WebViewHandle = { injectJavaScript: (js: string) => void; reload: () => void };
type MessageEvent = { nativeEvent: { data: string } };
const WebView = RNWebView as unknown as ComponentType<Record<string, unknown> & { ref?: Ref<WebViewHandle> }>;

type Pt = { lat: number; lng: number };
export type MapPlace = { id: string; lat: number; lng: number; radius: number; color: string; label: string; dim?: boolean; shape?: Pt[] };
export type MapPin = { lat: number; lng: number; radius: number; color: string; shape?: Pt[] };

type Props = {
  /** Places drawn on the map (tap one to select it). */
  places?: MapPlace[];
  /** The place being edited: draggable pin plus its circle. */
  pin?: MapPin;
  /** Change this number to move the camera to the pin (after search / my location). */
  focusKey?: number;
  /** Blue dot for where the phone is. */
  me?: { lat: number; lng: number } | null;
  height: number;
  onPick?: (lat: number, lng: number) => void;
  onSelectPlace?: (id: string) => void;
  /** True while a finger is on the map, so a parent ScrollView can stop scrolling. */
  onTouching?: (touching: boolean) => void;
  /** Freehand drawing mode: the finger draws an outline instead of moving the map. */
  drawing?: boolean;
  onShape?: (points: Pt[]) => void;
  /** Dark map style for dark mode. */
  dark?: boolean;
};

type MapState = { places: MapPlace[]; pin: MapPin | null; me: { lat: number; lng: number } | null; drawing: boolean };

// The map runs Leaflet + MapLibre (open-source) inside a WebView with free
// OpenFreeMap map data (no API key, no sign-up), so it looks the same on
// iPhone and Android. If the phone can't run MapLibre, it falls back to
// plain OpenStreetMap images.
/** JSON that is safe inside an inline <script> (a place name can't end the script tag). */
const js = (v: unknown) => JSON.stringify(v).replace(/</g, '\\u003c');

function buildHtml(initial: MapState, dark: boolean) {
  const bg = dark ? '#1B1E21' : '#EAE6DE';
  return `<!DOCTYPE html><html dir="ltr"><head>
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no">
<style>${LEAFLET_CSS}
${MAPLIBRE_CSS}
html,body,#map{margin:0;padding:0;height:100%;width:100%;background:${bg};}
.leaflet-container{background:${bg}}
.leaflet-control-attribution{font-size:9px;background:rgba(255,255,255,.7)!important}
.pin{width:30px;height:30px;border-radius:50% 50% 50% 0;transform:rotate(-45deg);border:3px solid #fff;box-shadow:0 3px 8px rgba(0,0,0,.3)}
.pin:after{content:'';position:absolute;width:10px;height:10px;border-radius:50%;background:#fff;left:7px;top:7px}
.tag{transform:translate(-50%,-50%);white-space:nowrap;font:600 12px -apple-system,Roboto,sans-serif;color:#fff;padding:4px 9px;border-radius:12px;box-shadow:0 2px 6px rgba(0,0,0,.25);display:inline-block}
.me{width:14px;height:14px;border-radius:50%;background:#2F7BF6;border:3px solid #fff;box-shadow:0 0 0 6px rgba(47,123,246,.2)}
#hint{display:none;position:absolute;z-index:999;left:50%;bottom:14px;transform:translateX(-50%);padding:8px 14px;border-radius:16px;background:rgba(30,77,64,.92);color:#fff;font:600 13px -apple-system,Roboto,sans-serif;white-space:nowrap}
#off{display:none;position:absolute;z-index:999;left:10px;right:10px;top:10px;padding:8px 10px;border-radius:10px;background:rgba(22,24,27,.8);color:#fff;font:13px -apple-system,Roboto,sans-serif;text-align:center}
</style></head><body><div id="map"></div><div id="off"></div><div id="hint"></div>
<script>${LEAFLET_JS}</script>
<script>${MAPLIBRE_JS}</script>
<script>${MAPLIBRE_LEAFLET_JS}</script>
<script>
(function(){
  var send=function(o){window.ReactNativeWebView&&window.ReactNativeWebView.postMessage(JSON.stringify(o));};
  var state=${js(initial)};
  var map=L.map('map',{zoomControl:false,attributionControl:true});
  var off=document.getElementById('off');
  function showOffline(){off.textContent=${js(t('zoneMapOffline'))};off.style.display='block';}
  function osmFallback(){
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'&copy; OpenStreetMap'})
     .on('tileerror',showOffline).on('tileload',function(){off.style.display='none';}).addTo(map);
  }
  var attribution='<a href="https://openfreemap.org">OpenFreeMap</a> &copy; <a href="https://www.openmaptiles.org/">OpenMapTiles</a> &copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>';
  var styles=${JSON.stringify(dark ? ['https://tiles.openfreemap.org/styles/dark', 'https://tiles.openfreemap.org/styles/positron'] : ['https://tiles.openfreemap.org/styles/positron'])};
  try{
    var gl=L.maplibreGL({style:styles[0],attribution:attribution,interactive:false}).addTo(map);
    var glMap=gl.getMaplibreMap(), styleIdx=0;
    glMap.on('error',function(e){
      var msg=String((e&&e.error&&e.error.message)||'');
      // Style not available: try the next one. Network trouble: say the map needs internet.
      if(!glMap.isStyleLoaded()&&styleIdx<styles.length-1){styleIdx++;glMap.setStyle(styles[styleIdx]);return;}
      if(/fetch|network|Failed|load/i.test(msg)) showOffline();
    });
    glMap.on('data',function(){off.style.display='none';});
  }catch(err){ osmFallback(); }
  var placesLayer=L.layerGroup().addTo(map), pinCircle=null, pinMarker=null, meMarker=null;
  function pinIcon(c){return L.divIcon({className:'',html:'<div class="pin" style="background:'+c+'"></div>',iconSize:[30,30],iconAnchor:[15,34]});}
  function drawPlaces(){
    placesLayer.clearLayers();
    state.places.forEach(function(p){
      var o=p.dim?0.35:1;
      var style={color:p.color,weight:2,opacity:o,fillColor:p.color,fillOpacity:0.15*o};
      var c=(p.shape&&p.shape.length>2)?L.polygon(p.shape.map(function(q){return [q.lat,q.lng];}),style).addTo(placesLayer):L.circle([p.lat,p.lng],L.extend({radius:p.radius},style)).addTo(placesLayer);
      var m=L.marker([p.lat,p.lng],{icon:L.divIcon({className:'',html:'<div class="tag" style="background:'+p.color+';opacity:'+(p.dim?0.6:1)+'">'+p.label.replace(/[<>&]/g,'')+'</div>',iconSize:[0,0]})}).addTo(placesLayer);
      var sel=function(){send({type:'select',id:p.id});};
      c.on('click',sel);m.on('click',sel);
    });
  }
  var pinLayer=L.layerGroup().addTo(map);
  function drawPin(){
    pinLayer.clearLayers();
    if(!state.pin) return;
    var pin=state.pin, ll=[pin.lat,pin.lng];
    if(pin.shape&&pin.shape.length>2){
      L.polygon(pin.shape.map(function(q){return [q.lat,q.lng];}),{color:pin.color,weight:3,fillColor:pin.color,fillOpacity:0.2}).addTo(pinLayer);
      return;
    }
    var circle=L.circle(ll,{radius:pin.radius,color:pin.color,weight:2,fillColor:pin.color,fillOpacity:state.drawing?0.06:0.18,opacity:state.drawing?0.4:1}).addTo(pinLayer);
    if(state.drawing) return;
    var marker=L.marker(ll,{draggable:true,icon:pinIcon(pin.color)}).addTo(pinLayer);
    marker.on('drag',function(e){circle.setLatLng(e.target.getLatLng());});
    marker.on('dragend',function(e){var p=e.target.getLatLng();send({type:'pick',lat:p.lat,lng:p.lng});});
  }
  // Freehand drawing with one finger.
  var el=map.getContainer(), drawPts=[], drawLine=null, drawingNow=false;
  function setDrawing(on){
    var hs=[map.dragging,map.touchZoom,map.doubleClickZoom,map.boxZoom,map.keyboard];
    hs.forEach(function(h){ if(!h) return; on?h.disable():h.enable(); });
    var hint=document.getElementById('hint'); hint.textContent=${js(t('drawHint'))}; hint.style.display=on?'block':'none';
  }
  function touchPoint(e){var tt=e.touches[0]||e.changedTouches[0]; var r=el.getBoundingClientRect(); return L.point(tt.clientX-r.left,tt.clientY-r.top);}
  function redrawLine(){ var lls=drawPts.map(function(p){return map.containerPointToLatLng(p);}); if(!drawLine) drawLine=L.polyline(lls,{color:(state.pin&&state.pin.color)||'#1E4D40',weight:4,dashArray:'1,8',lineCap:'round'}).addTo(map); else drawLine.setLatLngs(lls); }
  el.addEventListener('touchstart',function(e){ if(!state.drawing||e.touches.length>1) return; e.preventDefault(); e.stopPropagation(); drawingNow=true; drawPts=[touchPoint(e)]; redrawLine(); },{passive:false,capture:true});
  el.addEventListener('touchmove',function(e){ if(!state.drawing||!drawingNow) return; e.preventDefault(); e.stopPropagation(); var p=touchPoint(e), last=drawPts[drawPts.length-1]; if(!last||last.distanceTo(p)>3){drawPts.push(p); redrawLine();} },{passive:false,capture:true});
  el.addEventListener('touchend',function(e){
    if(!state.drawing||!drawingNow) return; e.preventDefault(); e.stopPropagation(); drawingNow=false;
    var simp=L.LineUtil.simplify(drawPts,4);
    if(drawLine){map.removeLayer(drawLine);drawLine=null;}
    if(simp.length<3) return;
    var b=L.bounds(simp); if(b.getSize().x<12&&b.getSize().y<12) return;
    var lls=simp.map(function(p){var q=map.containerPointToLatLng(p);return {lat:q.lat,lng:q.lng};});
    send({type:'shape',points:lls});
  },{passive:false,capture:true});
  function drawMe(){
    if(!state.me){ if(meMarker){map.removeLayer(meMarker);meMarker=null;} return; }
    var ll=[state.me.lat,state.me.lng];
    if(!meMarker) meMarker=L.marker(ll,{interactive:false,icon:L.divIcon({className:'',html:'<div class="me"></div>',iconSize:[20,20],iconAnchor:[10,10]})}).addTo(map);
    else meMarker.setLatLng(ll);
  }
  function focus(){
    if(state.pin){
      if(state.pin.shape&&state.pin.shape.length>2){ map.fitBounds(L.latLngBounds(state.pin.shape.map(function(q){return [q.lat,q.lng];})),{padding:[30,30],animate:true}); return; }
      map.fitBounds(L.latLng(state.pin.lat,state.pin.lng).toBounds(state.pin.radius*2.6),{animate:true}); return;
    }
    if(state.places.length){
      var b=L.latLngBounds([]);
      state.places.forEach(function(p){ if(p.shape&&p.shape.length>2){p.shape.forEach(function(q){b.extend([q.lat,q.lng]);});} else b.extend(L.latLng(p.lat,p.lng).toBounds(p.radius*2.4));});
      map.fitBounds(b,{padding:[24,24],maxZoom:16}); return;
    }
    if(state.me){ map.setView([state.me.lat,state.me.lng],14); return; }
    map.setView([31.5,34.9],7);
  }
  map.on('click',function(e){ if(state.pin&&!state.drawing&&!(state.pin.shape&&state.pin.shape.length>2)) send({type:'pick',lat:e.latlng.lat,lng:e.latlng.lng}); });
  window.__update=function(s,doFocus){ var hadMe=!!state.me, wasDrawing=state.drawing; state=s; if(wasDrawing!==state.drawing) setDrawing(state.drawing); drawPlaces(); drawPin(); drawMe(); if(doFocus||(!hadMe&&state.me&&!state.pin&&!state.places.length)) focus(); };
  setDrawing(state.drawing); drawPlaces(); drawPin(); drawMe(); focus();
  send({type:'ready'});
})();
</script></body></html>`;
}

export function PlaceMap({ places = [], pin, focusKey = 0, me = null, height, onPick, onSelectPlace, onTouching, drawing = false, onShape, dark = false }: Props) {
  const ref = useRef<WebViewHandle>(null);
  const [ready, setReady] = useState(false);
  const state: MapState = { places, pin: pin ?? null, me, drawing };
  const stateJson = JSON.stringify(state);
  // The page is built once; later changes are pushed in with injectJavaScript.
  const html = useMemo(() => buildHtml(state, dark), [dark]); // eslint-disable-line react-hooks/exhaustive-deps
  const lastFocus = useRef(focusKey);

  useEffect(() => {
    if (!ready) return;
    const doFocus = lastFocus.current !== focusKey;
    lastFocus.current = focusKey;
    ref.current?.injectJavaScript(`window.__update(${stateJson}, ${doFocus}); true;`);
  }, [ready, stateJson, focusKey]);

  const onMessage = (e: MessageEvent) => {
    try {
      const msg = JSON.parse(e.nativeEvent.data);
      if (msg.type === 'ready') setReady(true);
      else if (msg.type === 'pick' && typeof msg.lat === 'number' && typeof msg.lng === 'number') onPick?.(msg.lat, msg.lng);
      else if (msg.type === 'select' && typeof msg.id === 'string') onSelectPlace?.(msg.id);
      else if (msg.type === 'shape' && Array.isArray(msg.points)) {
        const pts = (msg.points as Pt[]).filter((p) => typeof p?.lat === 'number' && typeof p?.lng === 'number');
        if (pts.length >= 3) onShape?.(pts);
      }
    } catch {
      // ignore malformed messages
    }
  };

  return (
    <View
      style={[styles.wrap, { height, backgroundColor: colors.mapBg }]}
      onTouchStart={() => onTouching?.(true)}
      onTouchEnd={() => onTouching?.(false)}
      onTouchCancel={() => onTouching?.(false)}
    >
      <WebView
        ref={ref}
        source={{ html, baseUrl: 'https://localhost/' }}
        originWhitelist={['*']}
        onMessage={onMessage}
        accessibilityLabel={t('a11yMapLabel')}
        onLoadStart={() => setReady(false)}
        scrollEnabled={false}
        bounces={false}
        overScrollMode="never"
        nestedScrollEnabled
        setSupportMultipleWindows={false}
        style={styles.web}
        onContentProcessDidTerminate={() => ref.current?.reload()}
        onRenderProcessGone={() => ref.current?.reload()}
      />
      {!ready ? (
        <View style={[StyleSheet.absoluteFill, styles.loading, { backgroundColor: colors.mapBg }]} pointerEvents="none">
          <Text style={{ color: colors.muted }}>…</Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { borderRadius: r.lg, overflow: 'hidden', backgroundColor: 'transparent' },
  web: { flex: 1, backgroundColor: 'transparent' },
  loading: { alignItems: 'center', justifyContent: 'center' },
});
