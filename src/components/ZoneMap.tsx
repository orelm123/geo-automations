import { Platform, StyleSheet, Text, View } from 'react-native';
import { AppleMaps, GoogleMaps } from 'expo-maps';
import { colors } from './ui';

type Props = {
  latitude: number;
  longitude: number;
  radius: number;
  zoom?: number;
  onPick?: (coords: { latitude: number; longitude: number }) => void;
  height?: number;
};

/** Map with the zone pin and radius circle. Tap the map to move the pin. */
export function ZoneMap({ latitude, longitude, radius, zoom = 16, onPick, height = 280 }: Props) {
  const center = { latitude, longitude };
  const onMapClick = (e: { coordinates: { latitude?: number; longitude?: number } }) => {
    const { latitude: lat, longitude: lng } = e.coordinates;
    if (lat != null && lng != null) onPick?.({ latitude: lat, longitude: lng });
  };

  let map: React.ReactNode;
  if (Platform.OS === 'ios') {
    map = (
      <AppleMaps.View
        style={StyleSheet.absoluteFill}
        cameraPosition={{ coordinates: center, zoom }}
        markers={[{ id: 'zone', coordinates: center, tintColor: colors.primary }]}
        circles={[{ id: 'radius', center, radius, color: 'rgba(37,99,235,0.18)', lineColor: colors.primary, width: 2 }]}
        properties={{ isMyLocationEnabled: true }}
        uiSettings={{ myLocationButtonEnabled: true }}
        onMapClick={onMapClick}
      />
    );
  } else if (Platform.OS === 'android') {
    map = (
      <GoogleMaps.View
        style={StyleSheet.absoluteFill}
        cameraPosition={{ coordinates: center, zoom }}
        markers={[{ id: 'zone', coordinates: center }]}
        circles={[{ id: 'radius', center, radius, color: 'rgba(37,99,235,0.18)', lineColor: colors.primary, lineWidth: 4 }]}
        properties={{ isMyLocationEnabled: true }}
        uiSettings={{ myLocationButtonEnabled: true }}
        onMapClick={onMapClick}
      />
    );
  } else {
    map = (
      <View style={[StyleSheet.absoluteFill, { alignItems: 'center', justifyContent: 'center' }]}>
        <Text>Maps are available on iPhone and Android.</Text>
      </View>
    );
  }

  return <View style={{ height, borderRadius: 14, overflow: 'hidden', backgroundColor: '#E5E7EB' }}>{map}</View>;
}
