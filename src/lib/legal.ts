// Business details shown in the terms, privacy policy and accessibility statement.
// FILL THESE IN BEFORE PUBLISHING. Until then the app shows the bracketed text,
// so a missing detail is easy to spot. See docs/compliance/LEGAL_AUDIT.md.
export const LEGAL = {
  /** Who provides the app: your full name, or your business / company name and number. */
  operator: '[OPERATOR NAME]',
  /** A contact email for privacy, accessibility and general requests. */
  email: '[CONTACT EMAIL]',
  /** Name (or role) of the person who handles accessibility requests. */
  a11yContact: '[ACCESSIBILITY CONTACT NAME]',
};

/** Values for the {operator}, {email} and {a11yContact} placeholders in the legal texts. */
export const legalParams = () => ({ operator: LEGAL.operator, email: LEGAL.email, a11yContact: LEGAL.a11yContact });

/** Open-source software and data bundled in the app (shown on the licenses screen). */
export const LICENSES: { name: string; license: string; copyright: string }[] = [
  { name: 'React Native', license: 'MIT', copyright: '© Meta Platforms, Inc. and affiliates' },
  { name: 'React', license: 'MIT', copyright: '© Meta Platforms, Inc. and affiliates' },
  { name: 'Expo SDK and Expo Router', license: 'MIT', copyright: '© 650 Industries, Inc. (Expo)' },
  { name: 'Leaflet 1.9.4', license: 'BSD-2-Clause', copyright: '© 2010-2023 Volodymyr Agafonkin, © 2010-2011 CloudMade' },
  { name: 'MapLibre GL JS 5', license: 'BSD-3-Clause', copyright: '© 2023 MapLibre contributors, © 2020 Mapbox' },
  { name: 'maplibre-gl-leaflet', license: 'ISC', copyright: '© 2021 MapLibre contributors, © 2014 Mapbox' },
  { name: 'Ionicons (via @expo/vector-icons)', license: 'MIT', copyright: '© Ionic, © 2015 Joel Arvidsson' },
  { name: 'react-native-webview', license: 'MIT', copyright: '© 2015-present Facebook, Inc.' },
  { name: 'react-native-screens, react-native-safe-area-context', license: 'MIT', copyright: '© 2018 Software Mansion, © 2019 Th3rd Wave' },
  { name: '@react-native-community/slider, datetimepicker', license: 'MIT', copyright: '© 2019 React Native Community' },
  { name: '@react-native-google-signin/google-signin', license: 'MIT', copyright: '© 2015 Apptailor' },
  { name: 'Map data', license: 'ODbL 1.0', copyright: '© OpenStreetMap contributors' },
  { name: 'Map tiles and styles', license: 'OpenFreeMap / OpenMapTiles', copyright: '© OpenFreeMap, © OpenMapTiles' },
];
