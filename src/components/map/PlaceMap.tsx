import { ComponentType, Ref, useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { WebView as RNWebView } from 'react-native-webview';
import { LEAFLET_CSS, LEAFLET_JS } from './leafletAssets';
import { colors, radius as r } from '../../theme';
import { t } from '../../i18n';

// The library's combined iOS/Android/Windows prop types collapse to `never`
// with this TypeScript version, so the component is typed here by hand.
type WebViewHandle = { injectJavaScript: (js: string) => void; reload: () => void };
type MessageEvent = { nativeEvent: { data: string } };
const WebView = RNWebView as unknown as ComponentType<Record<string, unknown> & { ref?: Ref<WebViewHandle> }>;

export type MapPlace = { id: string; lat: number; lng: number; radius: number; color: string; label: string; dim?: boolean };
export type MapPin = { lat: number; lng: number; radius: number; color: string };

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
};

type MapState = { places: MapPlace[]; pin: MapPin | null; me: { lat: number; lng: number } | null };

// The map runs Leaflet (open-source) inside a WebView with free CARTO / OpenStreetMap
// tiles, so it needs no Google Maps key and looks the same on iPhone and Android.
function buildHtml(initial: MapState) {
  return `<!DOCTYPE html><html dir="ltr"><head>
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no">
<style>${LEAFLET_CSS}
html,body,#map{margin:0;padding:0;height:100%;width:100%;background:#EAE6DE;}
.leaflet-control-attribution{font-size:9px;background:rgba(255,255,255,.7)!important}
.pin{width:30px;height:30px;border-radius:50% 50% 50% 0;transform:rotate(-45deg);border:3px solid #fff;box-shadow:0 3px 8px rgba(0,0,0,.3)}
.pin:after{content:'';position:absolute;width:10px;height:10px;border-radius:50%;background:#fff;left:7px;top:7px}
.tag{transform:translate(-50%,-50%);white-space:nowrap;font:600 12px -apple-system,Roboto,sans-serif;color:#fff;padding:4px 9px;border-radius:12px;box-shadow:0 2px 6px rgba(0,0,0,.25);display:inline-block}
.me{width:14px;height:14px;border-radius:50%;background:#2F7BF6;border:3px solid #fff;box-shadow:0 0 0 6px rgba(47,123,246,.2)}
#off{display:none;position:absolute;z-index:999;left:10px;right:10px;top:10px;padding:8px 10px;border-radius:10px;background:rgba(22,24,27,.8);color:#fff;font:13px -apple-system,Roboto,sans-serif;text-align:center}
</style></head><body><div id="map"></div><div id="off"></div>
<script>${LEAFLET_JS}</script>
<script>
(function(){
  var send=function(o){window.ReactNativeWebView&&window.ReactNativeWebView.postMessage(JSON.stringify(o));};
  var state=${JSON.stringify(initial)};
  var map=L.map('map',{zoomControl:false,attributionControl:true});
  L.tileLayer('https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png',{subdomains:'abcd',maxZoom:20,attribution:'&copy; OpenStreetMap &copy; CARTO'})
   .on('tileerror',function(){var o=document.getElementById('off');o.textContent=${JSON.stringify(t('zoneMapOffline'))};o.style.display='block';})
   .on('tileload',function(){document.getElementById('off').style.display='none';})
   .addTo(map);
  var placesLayer=L.layerGroup().addTo(map), pinCircle=null, pinMarker=null, meMarker=null;
  function pinIcon(c){return L.divIcon({className:'',html:'<div class="pin" style="background:'+c+'"></div>',iconSize:[30,30],iconAnchor:[15,34]});}
  function drawPlaces(){
    placesLayer.clearLayers();
    state.places.forEach(function(p){
      var o=p.dim?0.35:1;
      var c=L.circle([p.lat,p.lng],{radius:p.radius,color:p.color,weight:2,opacity:o,fillColor:p.color,fillOpacity:0.15*o}).addTo(placesLayer);
      var m=L.marker([p.lat,p.lng],{icon:L.divIcon({className:'',html:'<div class="tag" style="background:'+p.color+';opacity:'+(p.dim?0.6:1)+'">'+p.label.replace(/[<>&]/g,'')+'</div>',iconSize:[0,0]})}).addTo(placesLayer);
      var sel=function(){send({type:'select',id:p.id});};
      c.on('click',sel);m.on('click',sel);
    });
  }
  function drawPin(){
    if(!state.pin){ if(pinCircle){map.removeLayer(pinCircle);map.removeLayer(pinMarker);pinCircle=pinMarker=null;} return; }
    var ll=[state.pin.lat,state.pin.lng];
    if(!pinCircle){
      pinCircle=L.circle(ll,{radius:state.pin.radius,color:state.pin.color,weight:2,fillColor:state.pin.color,fillOpacity:0.18}).addTo(map);
      pinMarker=L.marker(ll,{draggable:true,icon:pinIcon(state.pin.color)}).addTo(map);
      pinMarker.on('drag',function(e){pinCircle.setLatLng(e.target.getLatLng());});
      pinMarker.on('dragend',function(e){var p=e.target.getLatLng();send({type:'pick',lat:p.lat,lng:p.lng});});
    } else {
      pinCircle.setLatLng(ll); pinCircle.setRadius(state.pin.radius); pinCircle.setStyle({color:state.pin.color,fillColor:state.pin.color});
      pinMarker.setLatLng(ll); pinMarker.setIcon(pinIcon(state.pin.color));
    }
  }
  function drawMe(){
    if(!state.me){ if(meMarker){map.removeLayer(meMarker);meMarker=null;} return; }
    var ll=[state.me.lat,state.me.lng];
    if(!meMarker) meMarker=L.marker(ll,{interactive:false,icon:L.divIcon({className:'',html:'<div class="me"></div>',iconSize:[20,20],iconAnchor:[10,10]})}).addTo(map);
    else meMarker.setLatLng(ll);
  }
  function focus(){
    if(state.pin){ map.fitBounds(L.latLng(state.pin.lat,state.pin.lng).toBounds(state.pin.radius*2.6),{animate:true}); return; }
    if(state.places.length){
      var b=L.latLngBounds([]);
      state.places.forEach(function(p){b.extend(L.latLng(p.lat,p.lng).toBounds(p.radius*2.4));});
      map.fitBounds(b,{padding:[24,24],maxZoom:16}); return;
    }
    if(state.me){ map.setView([state.me.lat,state.me.lng],14); return; }
    map.setView([31.5,34.9],7);
  }
  map.on('click',function(e){ if(state.pin) send({type:'pick',lat:e.latlng.lat,lng:e.latlng.lng}); });
  window.__update=function(s,doFocus){ var hadMe=!!state.me; state=s; drawPlaces(); drawPin(); drawMe(); if(doFocus||(!hadMe&&state.me&&!state.pin&&!state.places.length)) focus(); };
  drawPlaces(); drawPin(); drawMe(); focus();
  send({type:'ready'});
})();
</script></body></html>`;
}

export function PlaceMap({ places = [], pin, focusKey = 0, me = null, height, onPick, onSelectPlace, onTouching }: Props) {
  const ref = useRef<WebViewHandle>(null);
  const [ready, setReady] = useState(false);
  const state: MapState = { places, pin: pin ?? null, me };
  const stateJson = JSON.stringify(state);
  // The page is built once; later changes are pushed in with injectJavaScript.
  const html = useMemo(() => buildHtml(state), []); // eslint-disable-line react-hooks/exhaustive-deps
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
    } catch {
      // ignore malformed messages
    }
  };

  return (
    <View
      style={[styles.wrap, { height }]}
      onTouchStart={() => onTouching?.(true)}
      onTouchEnd={() => onTouching?.(false)}
      onTouchCancel={() => onTouching?.(false)}
    >
      <WebView
        ref={ref}
        source={{ html, baseUrl: 'https://localhost/' }}
        originWhitelist={['*']}
        onMessage={onMessage}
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
        <View style={[StyleSheet.absoluteFill, styles.loading]} pointerEvents="none">
          <Text style={{ color: colors.muted }}>…</Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { borderRadius: r.lg, overflow: 'hidden', backgroundColor: '#EAE6DE' },
  web: { flex: 1, backgroundColor: 'transparent' },
  loading: { alignItems: 'center', justifyContent: 'center', backgroundColor: '#EAE6DE' },
});
