/**
 * Config de la configuración `dev-cloud`: el proyecto de Firebase `farma-jyv-dev`
 * (API y Auth reales de desarrollo, sin emuladores). Se usa con
 * `npm run start:dev-cloud` / `npm run build:dev-cloud` / `npm run deploy:dev`.
 */
export const environment = {
    production: false,
    useEmulators: false,
    apiBaseUrl: 'https://us-central1-farma-jyv-dev.cloudfunctions.net/api/v1',
    primeNgLicense:
      'eyJpZCI6ImIyYTFiMmZkLWVjYzItNDMxNi1iZGU2LTJhOWE1YTg0YTg5MyIsInByb2R1Y3QiOiJwcmltZXVpIiwidGllciI6ImNvbW11bml0eSIsInR5cGUiOiJkZXYiLCJpYXQiOjE3ODU1NDU5MTcsImV4cCI6MTgxNzA4MTkxN30.qU9mWYPh-N38tjPZluyU8GWqThw0DFVabnjlJf50TeU0aBBs8_dqlIBN7Mk5GSS-TfSPk-hxC0v-16yEhzehAQ',
    // TODO: pegar aquí la config de la app web de farma-jyv-dev
    // (consola de Firebase → Configuración del proyecto → Tus apps → SDK).
    firebase: {
        apiKey: 'AIzaSyC_VbjPu8NhqLEllpf3AEnNO2YU5ZmpMw4',
        authDomain: 'farma-jyv-dev.firebaseapp.com',
        projectId: 'farma-jyv-dev',
        storageBucket: 'farma-jyv-dev.firebasestorage.app',
        messagingSenderId: '1010983570492',
        appId: '1:1010983570492:web:cec53ccaa3966ee2bac739',
    },
};
