/**
 * Config local (default de `ng serve` / configuración `development`): usa los
 * emuladores de Firebase del backend (`npm run serve` en backend-farma-jyv/functions).
 * `apiBaseUrl` apunta a la función `api` del emulador (puerto 5001) con el prefijo
 * `/v1`, y Auth se conecta al emulador en 127.0.0.1:9099. El proyecto `demo-farmajyv`
 * es a propósito: con el prefijo `demo-` los SDK nunca tocan recursos reales.
 */
export const environment = {
    production: false,
    useEmulators: true,
    apiBaseUrl: 'http://127.0.0.1:5001/demo-farmajyv/us-central1/api/v1',
    primeNgLicense:
      'eyJpZCI6ImIyYTFiMmZkLWVjYzItNDMxNi1iZGU2LTJhOWE1YTg0YTg5MyIsInByb2R1Y3QiOiJwcmltZXVpIiwidGllciI6ImNvbW11bml0eSIsInR5cGUiOiJkZXYiLCJpYXQiOjE3ODU1NDU5MTcsImV4cCI6MTgxNzA4MTkxN30.qU9mWYPh-N38tjPZluyU8GWqThw0DFVabnjlJf50TeU0aBBs8_dqlIBN7Mk5GSS-TfSPk-hxC0v-16yEhzehAQ',
    firebase: {
        apiKey: 'demo-api-key',
        authDomain: 'demo-farmajyv.firebaseapp.com',
        projectId: 'demo-farmajyv',
        storageBucket: 'demo-farmajyv.appspot.com',
        messagingSenderId: '0',
        appId: 'demo-app',
    },
};
